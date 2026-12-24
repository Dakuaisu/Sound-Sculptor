# Sound Sculptor

[![CI](https://github.com/Dakuaisu/Sound-Sculptor/actions/workflows/ci.yml/badge.svg)](https://github.com/Dakuaisu/Sound-Sculptor/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Turn a mood, seven audio sliders, or a sentence into a private playlist in your Spotify account.

![Sound Sculptor demo: changing the landscape by mood, previewing a mood mix, fine-tuning it with sliders, and saving it](docs/demo.gif)

> The public `/demo` route works without login using a small fictional, distributable
> sample catalog. It makes no Spotify or OpenAI calls and cannot save or play tracks.
> A deployed instance is still needed to use it online.

## Features

**Two ways to create playlists:**

1. **Sculpt It Yourself** — Choose one or more moods (or leave them blank for balanced defaults) and preview the closest matches from a nearest-neighbour index of 1.2M tracks. Optionally fine-tune seven audio sliders (danceability, energy, acousticness, instrumentalness, loudness, tempo, liveness) and update the preview. KNN doesn't learn anything: the seven audio features of every track are standardized (zero mean, unit variance, so no feature dominates the distance) and indexed. The preview settings become a point in that space, and the nearest tracks by Euclidean distance form the playlist.

2. **AI Generated** — Describe what you want in plain text ("chill vibes for a rainy afternoon"). The OpenAI model named in `OPENAI_MODEL` (required, no default; it must support strict `json_schema` structured outputs) returns `{playlist_name, songs: [{title, artist}]}`. Each song is searched on Spotify with `track:`/`artist:` filters and kept only if its normalized title and a credited artist match. Unmatched suggestions are shown with their reason instead of being silently swapped.

Both flows produce an editable draft first. Rename the playlist, remove a track, or
search for and explicitly select a replacement. Only **Save playlist to Spotify**
creates a private playlist in your account.

In a mood draft, **Fine-tune this mix** opens the exact settings used for its
preview. **Cancel** returns to the unchanged draft; **Update preview** regenerates
the tracks while keeping the playlist name. Updating replaces previous track edits.

The **sample studio** at `/demo` lets anyone select a mood, adjust energy, generate a
sample draft and swap individual tracks. Its invented titles, artists and feature
values are included under this repository's MIT license; they are not Spotify data.

For an **ordered mood journey**, select at least two moods, arrange their order,
and preview the result; each stage can be fine-tuned afterward. The existing nearest-neighbour index is queried once
per stage; results are joined in stage order with repeated track IDs kept only at
their first occurrence. The result is one editable draft, not a new model.

## How it works

```mermaid
flowchart LR
  subgraph sliders [Sculpt it yourself]
    S["Mood presets or defaults<br/>(7 sliders optional)"] --> SC["StandardScaler<br/>(fitted on the dataset)"] --> K["KNN index<br/>1.2M tracks"]
  end
  subgraph ai [AI generated]
    P[Text prompt] --> L[OpenAI model] --> J["Structured output<br/>{playlist_name, songs}"] --> Q["Spotify search<br/>track: + artist:"] --> A{"Title and credited<br/>artist match?"}
    A -- no --> X["not_found<br/>(dropped)"]
    Q -- error --> F["search_failed<br/>(dropped)"]
  end
  K -- "nearest PREDICT_N (20)" --> D[Editable draft]
  A -- yes --> D
  D -- "explicit save" --> PL[Private Spotify playlist]
```

- **Sliders:** the browser maps each 0–100 slider onto that feature's range in the dataset
  and sends the values to `POST /api/predict`. The server standardizes them with the
  same scaler the index was built with and queries up to three times `PREDICT_N`
  (default 20) candidates. **Closest** uses the nearest tracks; **More variety**
  spreads selections through that pool, trading some closeness for variety. Unused
  candidates can replace individual draft tracks. `POST /api/tracks` resolves Spotify metadata
  with one Get Track request (`GET /tracks/{id}`) per track, at most 50 per call, because Get
  Several Tracks is removed for Development Mode apps. A preview looks up only its draft tracks;
  a candidate is looked up when it is swapped in. Unavailable tracks are reported and left out.
  Controls display the requested target in BPM, dB, or a normalized percentage;
  nearest-neighbour results are not guarantees that each track matches every target.
  The indexed catalog contains releases through December 18, 2020.
- **AI:** `POST /api/ai/generate` asks the model for 10–30 songs under a strict JSON
  schema, looks up at most 30 of them on Spotify, keeps a hit only if its title and one of its
  credited artists match (case, accents, punctuation, `feat.`/`&`/`,` credits and
  `&`/`+`/`and` are normalized; remaster and `(feat. …)` title labels are ignored), and returns an editable draft without writing to Spotify.
  The response marks every suggestion `matched`, `not_found`, `search_failed`, or
  `invalid_metadata` (title or artist exceeds 200 characters), and includes `match_rate`.
  Overlong metadata is never truncated or searched; regenerate the draft or search for a replacement.
  After a Spotify rate-limit response, or 60 seconds of searching, the remaining songs are marked
  `search_failed` instead of being searched. Retry a temporary search failure without
  regenerating the other songs. For a song that was not found, `POST /api/ai/alternatives`
  asks the model for 5 similar songs and searches only those (a separate rate-limit
  bucket from generation); choose one explicitly. Existing edits are retained and no
  alternative is inserted automatically.
- **Review:** `POST /api/search-tracks` supplies replacement choices. The explicit
  save action sends the edited name and ordered track IDs to `POST /api/create-playlist`.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, React Router v6, Zustand, Vite, Tailwind CSS, Framer Motion |
| Backend | Flask, Blueprints, SpotiPy, OpenAI SDK, Flask-Session, Flask-Limiter |
| ML | scikit-learn `StandardScaler` + `NearestNeighbors`, joblib, pandas |
| Infra | Docker, Nginx, Gunicorn |

## Quick Start

### Prerequisites

- Python 3.11 (the version the pinned constraints, Docker image and CI use)
- Node.js 18+
- [Spotify Developer App](https://developer.spotify.com/dashboard) (get Client ID & Secret, and add your Spotify account under User Management)
- OpenAI API key (optional, for AI playlists)
- For slider playlists: `server/knn_index.pkl`, built from `tracks_features.csv` (see [Data](#data))

### Setup

```bash
# Clone
git clone https://github.com/Dakuaisu/Sound-Sculptor.git
cd Sound-Sculptor

# Environment variables
cp .env.example .env
# Edit .env: add your Spotify and OpenAI credentials, and replace SECRET_KEY with
# a random value, such as the output of: openssl rand -hex 32

# Backend
pip install -r server/requirements.txt   # pinned via server/constraints.txt

# Frontend
cd soundfrnt && npm install && cd ..
```

### Development

```bash
# Terminal 1 — Flask backend
python -m server.run

# Terminal 2 — Vite dev server (proxies /api to Flask)
cd soundfrnt && npm run dev
```

Open http://127.0.0.1:5173 (not `localhost`: the session cookie must be on the same host as the OAuth callback).

### Docker (Production)

```bash
# Build and run
docker compose up -d

# Or step by step
docker build -t sound-sculptor .
docker run -p 80:80 --env-file .env sound-sculptor
```

Open http://127.0.0.1

> **Note:** docker-compose mounts `./server/knn_index.pkl` into the container. Without it the AI flow still works, and `/api/predict` returns 503 with a startup warning telling you to build the index.
> Starting compose before the index exists makes Docker create an empty directory at
> `server/knn_index.pkl`; remove it (`rmdir server/knn_index.pkl`, with `sudo` on Linux) before
> running `scripts/build_index.py`, which otherwise stops with that instruction.

### Deploying beyond your machine

The image serves plain HTTP on port 80. Put it behind a TLS-terminating proxy, then:

- set `SESSION_COOKIE_SECURE=1` so the session cookie is only sent over HTTPS;
- for Docker Compose, set `COMPOSE_PUBLIC_ORIGIN` in `.env` to your `https://` origin
  without a trailing slash. Compose derives the frontend URL and the OAuth callback
  (`<origin>/api/callback`) from it. Without this setting it uses `http://127.0.0.1`;
  for `docker run`, set `FRONTEND_URL` and `SPOTIFY_REDIRECT_URI` directly;
- set `TRUSTED_PROXY_HOPS=2` (the bundled nginx plus your proxy) so the AI rate limits count
  each client's address instead of your proxy's. Never set it higher than the number of proxies
  that append to `X-Forwarded-For`, or clients can choose the address the limit sees.

### Spotify OAuth Setup

Add these redirect URIs in your [Spotify Dashboard](https://developer.spotify.com/dashboard) and set `SPOTIFY_REDIRECT_URI` to the one you use:

- Development (Vite): `http://127.0.0.1:5173/api/callback`
- Docker (local): `http://127.0.0.1/api/callback`
- Production: `https://your-domain/api/callback` (Spotify requires HTTPS for non-loopback hosts)

## Data

The slider flow runs on the Kaggle dataset
[Spotify 1.2M+ Songs](https://www.kaggle.com/datasets/rodolfofigueroa/spotify-12m-songs)
(`rodolfofigueroa/spotify-12m-songs`): one row per track with Spotify's audio features.
Kaggle lists its licence as **Unknown**, so neither `tracks_features.csv` nor the index
built from it (`server/knn_index.pkl`, 184 MB) is ever committed or redistributed here;
both are gitignored. Build the index yourself:

1. Download `tracks_features.csv` from the Kaggle page above (needs a Kaggle account).
   The copy used during development came from a public Hugging Face mirror
   (`TrishankV/Song-REcc`); its size matches Kaggle's listing and its SHA-256 is
   `39ee20762e4bbfe9aefbef7464c5500091eecfdbe0a45d33981898be2530a9e6`.
2. Put it at `server/tracks_features.csv`.
3. `python scripts/build_index.py` takes about 5 s and about 600 MB of RAM. The CSV
   has 1,204,025 rows; 2,777 with `tempo == 0` (which also have `danceability == 0`,
   i.e. failed analyses) are excluded, leaving 1,201,248 indexed tracks.

The script warns if the CSV's feature ranges differ from the slider ranges in
`soundfrnt/src/lib/featureRanges.json`.

## Limitations

- **Only allowlisted Spotify accounts can log in.** The Spotify app runs in development
  mode, which restricts login to the accounts added under User Management in the
  Spotify Developer Dashboard. The fictional demo does not require an account; real
  playlists require your own Spotify app and an allowed account.
- **The slider catalogue is a static snapshot.** The dataset's newest release date is
  2020-12-18, so slider playlists never include anything released after 2020.
- **LLMs can suggest songs that don't exist,** or credit them to the wrong artist. That
  is why every AI suggestion goes through the Spotify search and title/artist checks, and the
  ones that fail are reported instead of being quietly replaced. An AI playlist can
  therefore be shorter than what the model suggested; if nothing matches, no playlist
  is created. Exact normalized title matching can also leave out a real song when its
  Spotify title includes a different version or remaster suffix.

## Testing

```bash
pip install -r server/requirements-dev.txt
ruff check server scripts                 # backend lint
python -m pytest server/tests -q          # backend tests
(cd soundfrnt && npm run lint && npm test && npm run build)
./scripts/docker-smoke.sh                 # needs Docker
```

## Recording the demo GIF

Record the screen (macOS: <kbd>Cmd</kbd>+<kbd>Shift</kbd>+<kbd>5</kbd>, "Record Selected
Portion"), then convert it with `ffmpeg`:

```bash
scripts/make_demo_gif.sh ~/Desktop/recording.mov            # writes docs/demo.gif
FPS=10 WIDTH=800 START=2 DURATION=40 scripts/make_demo_gif.sh recording.mov
```

The script builds a palette from the clip before encoding, which keeps the GIF small and sharp.

## Project Structure

```
Sound-Sculptor/
├── server/                  # Flask backend
│   ├── app.py               # Factory pattern (create_app)
│   ├── config.py            # Environment-based configuration
│   ├── run.py               # Development entry point
│   ├── requirements.txt
│   ├── blueprints/
│   │   ├── auth.py          # /api/connect, /api/callback, /api/me, /api/logout
│   │   ├── playlist.py      # /api/predict, /api/tracks, /api/search-tracks, /api/create-playlist
│   │   └── ai.py            # /api/ai/generate, /api/ai/alternatives, /api/ai/retry
│   ├── services/
│   │   ├── spotify.py       # OAuth + token management
│   │   └── ml.py            # Build/load the KNN index, nearest-neighbour queries
│   └── tests/               # pytest suite (no network; synthetic fixtures)
├── soundfrnt/               # React SPA
│   ├── src/
│   │   ├── App.jsx          # Routes
│   │   ├── components/      # Landscape, brand/, layout/, ui/ (see DESIGN.md)
│   │   ├── pages/           # Landing, Connect, Choice, wizard steps, Finished
│   │   ├── stores/          # Zustand state management
│   │   ├── services/        # API client
│   │   ├── hooks/, lib/     # auth bootstrap, scene recipes and painter, helpers
│   │   └── styles/          # Tailwind entry CSS
│   └── vite.config.js       # Dev proxy + build config
├── scripts/build_index.py   # Builds server/knn_index.pkl from tracks_features.csv
├── scripts/docker-smoke.sh  # Builds the image and checks container behaviour
├── scripts/make_demo_gif.sh # Screen recording (.mov) → docs/demo.gif
├── .github/workflows/ci.yml # ruff + pytest, frontend lint + test + build, Docker smoke, gitleaks
├── Dockerfile               # Multi-stage: Node build → Python + Nginx
├── docker-compose.yml       # Production stack (app + model volumes)
├── nginx.conf               # SPA routing + API proxy
└── .env.example             # Required environment variables
```

## Screenshots

**Landing page**
![Landing page: "Playlists shaped by how you feel" over a painted lake, with a mood switcher](docs/screenshots/01-landing.png)

**About**
![About page: "A feeling is a place to start" above a sunlit meadow](docs/screenshots/02-about.png)

**Connect your Spotify account**
![Connect page with a landscape, the permissions requested and a Connect with Spotify button](docs/screenshots/03-connect.png)

**Choose how to create**
![Choice page: Pick moods or Describe it](docs/screenshots/04-choice.png)

**AI: describe your vibe**
![AI prompt page with a typed prompt and suggestions](docs/screenshots/05-ai-prompt.png)

**AI: generating**
![Loading page reading "Building your draft" above the typed prompt](docs/screenshots/06-ai-generating.png)

**AI: finished, with match results**
![Finished page: the saved playlist, its tracklist, and how many suggestions were found on Spotify](docs/screenshots/07-ai-finished.png)

**Sculpt it: pick moods**
![Mood step: six painted scenes with Calm and Reflective selected](docs/screenshots/08-mood.png)

**Sculpt it: fine-tune the sliders**
![Fine-tune step: audio sliders beside a landscape that changes with them](docs/screenshots/09-sliders.png)

## License

[MIT](LICENSE). The dataset isn't covered by this licence and isn't included; see [Data](#data).
