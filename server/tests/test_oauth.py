import base64
import zlib
from urllib.parse import parse_qs, urlparse

from spotipy.oauth2 import SpotifyOAuth


def _authorize_query(resp):
    return parse_qs(urlparse(resp.headers['Location']).query)


def test_redirect_uri_comes_from_config_not_request_headers(app, client):
    app.config['SPOTIFY_REDIRECT_URI'] = 'http://127.0.0.1:5173/api/callback'
    resp = client.get('/api/connect', headers={'Host': 'evil.test', 'X-Forwarded-Host': 'evil.test'})
    assert _authorize_query(resp)['redirect_uri'] == ['http://127.0.0.1:5173/api/callback']


def test_callback_with_matching_state_stores_token(app, client, monkeypatch):
    fake_token = {'access_token': 'synthetic', 'refresh_token': 'synthetic', 'expires_at': 9999999999}
    monkeypatch.setattr(SpotifyOAuth, 'get_access_token', lambda self, code, check_cache=False: fake_token)
    state = _authorize_query(client.get('/api/connect'))['state'][0]

    resp = client.get(f'/api/callback?code=abc&state={state}')
    assert resp.headers['Location'] == f"{app.config['FRONTEND_URL']}/choice"
    with client.session_transaction() as sess:
        assert sess['token_info'] == fake_token


def test_callback_with_wrong_state_is_rejected(app, client):
    client.get('/api/connect')
    resp = client.get('/api/callback?code=abc&state=forged')
    assert resp.headers['Location'] == f"{app.config['FRONTEND_URL']}/connect?error=state"
    with client.session_transaction() as sess:
        assert 'token_info' not in sess


def test_denied_consent_is_reported_on_the_connect_screen(app, client):
    client.get('/api/connect')
    resp = client.get('/api/callback?error=access_denied')
    assert resp.headers['Location'] == f"{app.config['FRONTEND_URL']}/connect?error=denied"


def test_failed_token_exchange_is_reported_on_the_connect_screen(app, client, monkeypatch):
    import requests
    from spotipy.oauth2 import SpotifyOauthError

    for failure in (SpotifyOauthError('error: invalid_grant', error='invalid_grant'),
                    requests.exceptions.ConnectionError('synthetic')):
        def exchange(self, code, check_cache=False, failure=failure):
            raise failure

        monkeypatch.setattr(SpotifyOAuth, 'get_access_token', exchange)
        state = _authorize_query(client.get('/api/connect'))['state'][0]
        resp = client.get(f'/api/callback?code=abc&state={state}')
        assert resp.headers['Location'] == f"{app.config['FRONTEND_URL']}/connect?error=token", failure
        with client.session_transaction() as sess:
            assert 'token_info' not in sess


def _login(client, monkeypatch, token):
    monkeypatch.setattr(SpotifyOAuth, 'get_access_token', lambda self, code, check_cache=False: token)
    state = _authorize_query(client.get('/api/connect'))['state'][0]
    client.get(f'/api/callback?code=abc&state={state}')


def _decode_like_flask_cookie(value):
    """Undo itsdangerous' encoding (no key needed), as an attacker holding the cookie could."""
    compressed = value.startswith('.')
    payload = value.lstrip('.').split('.')[0]
    data = base64.urlsafe_b64decode(payload + '=' * (-len(payload) % 4))
    return zlib.decompress(data) if compressed else data


def test_session_cookie_does_not_contain_spotify_tokens(app, client, monkeypatch):
    _login(client, monkeypatch, {'access_token': 'SYNTH_ACCESS', 'refresh_token': 'SYNTH_REFRESH',
                                 'expires_at': 9999999999})
    cookie = client.get_cookie(app.config['SESSION_COOKIE_NAME']).value
    assert 'SYNTH_' not in cookie
    try:
        assert b'SYNTH_' not in _decode_like_flask_cookie(cookie)
    except (ValueError, zlib.error):
        pass


def test_session_id_rotates_on_login(app, client, monkeypatch):
    monkeypatch.setattr(SpotifyOAuth, 'get_access_token', lambda self, code, check_cache=False: {
        'access_token': 'a', 'refresh_token': 'r', 'expires_at': 9999999999})
    state = _authorize_query(client.get('/api/connect'))['state'][0]
    with client.session_transaction() as sess:
        sess['planted'] = True
    before = client.get_cookie(app.config['SESSION_COOKIE_NAME']).value
    client.get(f'/api/callback?code=abc&state={state}')
    after = client.get_cookie(app.config['SESSION_COOKIE_NAME']).value
    assert before != after


def test_anonymous_connects_cannot_evict_a_logged_in_session(tmp_path, monkeypatch):
    import itertools

    import cachelib.file
    import spotipy
    from cachelib import FileSystemCache
    from server.app import create_app
    from server.config import Config

    class SmallStore(Config):
        SESSION_CACHELIB = FileSystemCache(str(tmp_path), threshold=5, mode=0o600)

    # One second per call, so later sessions really expire later (cachelib stores whole seconds).
    clock = itertools.count(1_800_000_000)
    monkeypatch.setattr(cachelib.file, 'time', lambda: next(clock))
    app = create_app(SmallStore)
    app.config['TESTING'] = True
    monkeypatch.setattr(spotipy.Spotify, 'current_user', lambda self: {'id': 'synthetic-user'})
    user = app.test_client()
    _login(user, monkeypatch, {'access_token': 'a', 'refresh_token': 'r', 'expires_at': 9999999999})
    for _ in range(20):
        app.test_client().get('/api/connect')
    assert user.get('/api/me').status_code == 200


def test_oauth_state_cookie_is_scoped_to_the_callback_and_cleared(app, client, monkeypatch):
    _login(client, monkeypatch, {'access_token': 'a', 'refresh_token': 'r', 'expires_at': 9999999999})
    assert client.get_cookie('oauth_state', path='/api/callback') is None
    resp = client.get('/api/connect')
    cookie = next(h for h in resp.headers.getlist('Set-Cookie') if h.startswith('oauth_state='))
    assert 'HttpOnly' in cookie and 'Path=/api/callback' in cookie and 'SameSite=Lax' in cookie
