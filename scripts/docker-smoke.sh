#!/usr/bin/env bash
# Builds the production image and checks container-level behaviour.
# --context-only runs the synthetic COPY regression without resolving any base image.
set -euo pipefail

fail() { echo "FAIL: $*"; exit 1; }

check_build_context() (
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  context="$tmp/context"
  excluded=(server/knn_index.pkl server/tracks_features.csv server/.env server/.env.local
            server/.cache server/__pycache__/x.pyc soundfrnt/node_modules/pkg/index.js soundfrnt/dist/old.js
            root.pkl root.csv .env)
  included=(server/app.py soundfrnt/src/App.jsx)
  for path in "${excluded[@]}" "${included[@]}"; do
    mkdir -p "$context/$(dirname "$path")"
    printf 'synthetic\n' > "$context/$path"
  done
  cp .dockerignore "$context/"
  printf '%s\n' 'FROM scratch' 'COPY . /app/' > "$context/Dockerfile"
  docker build --network=none -q --output "type=local,dest=$tmp/export" "$context" >/dev/null
  for path in "${excluded[@]}"; do
    [ ! -e "$tmp/export/app/$path" ] || fail "synthetic $path leaked into the build"
  done
  for path in "${included[@]}"; do
    [ -f "$tmp/export/app/$path" ] || fail "$path was excluded from the build"
  done
  echo "ok: nested local files are excluded from the build context"
)

check_build_context
[ "${1:-}" != --context-only ] || exit 0

IMAGE=sound-sculptor-smoke
PORT=${PORT:-18080}
NAME=ss-smoke-$$
trap 'docker rm -f "$NAME" >/dev/null 2>&1 || true' EXIT

docker build -q -t "$IMAGE" . >/dev/null

docker run -d --name "$NAME" -p "127.0.0.1:$PORT:80" \
  -e SECRET_KEY="$(openssl rand -hex 16)" -e CLIENT_ID=x -e CLIENT_SECRET=x "$IMAGE" >/dev/null
base="http://127.0.0.1:$PORT"
http() { curl --noproxy '*' -fsS "$@"; }
for _ in $(seq 1 20); do http "$base/api/health" >/dev/null && break; sleep 1; done

artifacts=$(docker exec "$NAME" find /app \( -name '*.pkl' -o -name '*.csv' \) -print)
[ -z "$artifacts" ] || fail "ML files baked into /app: $artifacts"
echo "ok: production image contains no ML artifacts or dataset CSVs"

index=$(http "$base/")
js=$(grep -m1 -oE '/assets/[^" ]+\.js' <<<"$index")
css=$(grep -m1 -oE '/assets/[^" ]+\.css' <<<"$index")
for path in / /index.html /connect "$js" "$css" /api/health; do
  headers=$(http -D - -o /dev/null -H 'Accept-Encoding: gzip' "$base$path")
  for h in X-Content-Type-Options Referrer-Policy X-Frame-Options Content-Security-Policy; do
    grep -qi "^$h:" <<<"$headers" || fail "$path is missing $h"
  done
  case "$path" in
    /|/index.html|/connect)
      grep -qi '^Cache-Control: no-cache' <<<"$headers" || fail "$path does not revalidate" ;;
    /assets/*)
      grep -qi '^Cache-Control:.*max-age=31536000' <<<"$headers" || fail "$path lacks a one-year TTL"
      grep -qi '^Cache-Control:.*immutable' <<<"$headers" || fail "$path lacks immutable caching"
      grep -qi '^Content-Encoding: gzip' <<<"$headers" || fail "$path is not compressed" ;;
  esac
done
echo "ok: SPA revalidation, gzip and immutable assets, and security headers"

log_probe="/connect?smoke=$NAME"
http "$base$log_probe" >/dev/null
for _ in $(seq 1 5); do
  logs=$(docker logs "$NAME" 2>&1)
  grep -Fq "GET $log_probe " <<<"$logs" && break
  sleep 1
done
grep -Fq "GET $log_probe " <<<"$logs" || fail "nginx request missing from docker logs"
echo "ok: nginx access log is visible in docker logs"

root_gunicorn=$(docker exec "$NAME" sh -c 'for p in /proc/[0-9]*; do
  argv0=$(tr "\0" "\n" < "$p/cmdline" 2>/dev/null | head -1)
  case "$argv0" in *python*) ;; *) continue ;; esac
  grep -q gunicorn "$p/cmdline" && grep -q "^Uid:[[:space:]]*0[[:space:]]" "$p/status" && echo "${p#/proc/}"
done' || true)
[ -z "$root_gunicorn" ] || fail "gunicorn running as root (pids: $root_gunicorn)"
echo "ok: gunicorn does not run as root"

logs=$(docker logs "$NAME" 2>&1)
! grep -q "Permission denied" <<<"$logs" || fail "permission errors in container logs"
echo "ok: no permission errors in logs"

docker exec "$NAME" sh -c 'kill -TERM $(for p in /proc/[0-9]*; do
  grep -q gunicorn "$p/cmdline" 2>/dev/null && echo "${p#/proc/}"; done | sort -n | head -1)'
for _ in $(seq 1 15); do [ "$(docker inspect -f '{{.State.Running}}' "$NAME")" = false ] && break; sleep 1; done
[ "$(docker inspect -f '{{.State.Running}}' "$NAME")" = false ] || fail "container kept running after gunicorn exited"
echo "ok: container exits when gunicorn exits"
docker rm -f "$NAME" >/dev/null

# Exercise the same read-only file mount as Compose without any real dataset.
check_index_mount() (
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  docker run --rm --network=none --entrypoint python "$IMAGE" -c '
import io
import sys
import joblib
import pandas as pd
from server.services.ml import FEATURE_KEYS, build_index
buf = io.BytesIO()
joblib.dump(build_index(pd.DataFrame([dict.fromkeys(FEATURE_KEYS, 0.5) | {"id": "synthetic"}])), buf)
sys.stdout.buffer.write(buf.getvalue())
' > "$tmp/knn_index.pkl"
  chmod 644 "$tmp/knn_index.pkl"
  docker run --rm --network=none --mount "type=bind,src=$tmp/knn_index.pkl,dst=/app/server/knn_index.pkl,readonly" \
    --entrypoint setpriv "$IMAGE" --reuid=app --regid=app --init-groups python -c '
from server.services.ml import FEATURE_KEYS, predict_songs
assert predict_songs(dict.fromkeys(FEATURE_KEYS, 0.5), 1) == ["synthetic"]
'
  echo "ok: app user can load a synthetic index from the read-only mount"
)
check_index_mount

docker run -d --name "$NAME" -e SECRET_KEY=change-me-to-a-random-string -e FLASK_ENV=development \
  -e CLIENT_ID=x -e CLIENT_SECRET=x "$IMAGE" >/dev/null
for _ in $(seq 1 20); do [ "$(docker inspect -f '{{.State.Running}}' "$NAME")" = false ] && break; sleep 1; done
[ "$(docker inspect -f '{{.State.Running}}' "$NAME")" = false ] || fail "container started with the placeholder SECRET_KEY"
echo "ok: container refuses the placeholder SECRET_KEY"
docker rm -f "$NAME" >/dev/null

echo "PASS"
