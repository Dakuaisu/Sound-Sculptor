import os
import stat

import pytest
from flask import Flask

from server.config import Config, _private_dir


def test_session_dir_is_created_private(tmp_path):
    path = tmp_path / 'sessions'
    _private_dir(str(path))
    assert stat.S_IMODE(path.stat().st_mode) == 0o700


def test_existing_session_dir_is_tightened(tmp_path):
    path = tmp_path / 'sessions'
    path.mkdir()
    os.chmod(path, 0o777)
    _private_dir(str(path))
    assert stat.S_IMODE(path.stat().st_mode) == 0o700


def test_session_dir_owned_by_another_user_is_refused(tmp_path, monkeypatch):
    uid = os.getuid()
    monkeypatch.setattr(os, 'getuid', lambda: uid + 1)
    with pytest.raises(RuntimeError, match='another user'):
        _private_dir(str(tmp_path))


def _app(secret):
    app = Flask(__name__)
    app.config.update(SECRET_KEY=secret, SPOTIFY_CLIENT_ID='id', SPOTIFY_CLIENT_SECRET='s')
    return app


@pytest.mark.parametrize('secret', ['dev-fallback-change-me', 'change-me-to-a-random-string', ''])
def test_production_rejects_placeholder_secret_keys(monkeypatch, secret):
    monkeypatch.setenv('FLASK_ENV', 'production')
    with pytest.raises(RuntimeError, match='SECRET_KEY'):
        Config.validate(_app(secret))


def test_production_accepts_real_secret_key(monkeypatch):
    monkeypatch.setenv('FLASK_ENV', 'production')
    Config.validate(_app('a-real-randomly-generated-value'))
