"""Endpoint-level tests using the Flask test client.

These exercise validation, the central error handlers, and the token-refresh
guard WITHOUT any network access (no real Spotify/OpenAI calls are reached).
"""
import pytest


def test_health_ok(client):
    resp = client.get('/api/health')
    assert resp.status_code == 200
    assert resp.get_json()['status'] == 'ok'


def test_me_requires_auth_returns_json_401(client):
    resp = client.get('/api/me')
    assert resp.status_code == 401
    assert 'error' in resp.get_json()


def test_expired_token_without_refresh_returns_401(client):
    # Token present but expired and missing a refresh_token -> clean 401, no 500.
    with client.session_transaction() as sess:
        sess['token_info'] = {'access_token': 'x', 'expires_at': 0}
    resp = client.get('/api/me')
    assert resp.status_code == 401


def test_predict_requires_json(client, connected):
    assert client.post('/api/predict', json={}).status_code == 400


def test_predict_requires_a_connected_session(client, monkeypatch):
    from server.blueprints import playlist
    monkeypatch.setattr(playlist, 'predict_songs', lambda f, n: ['t1'])
    resp = client.post('/api/predict', json=_VALID_FEATURES)
    assert resp.status_code == 401
    assert 'error' in resp.get_json()


@pytest.mark.parametrize('path, body', [
    ('/api/ai/generate', {'prompt': 123}),
    ('/api/ai/generate', {'prompt': None}),
    ('/api/ai/generate', ['x']),
    ('/api/predict', 5),
    ('/api/predict', True),
    ('/api/tracks', ['a']),
    ('/api/search-tracks', 'abc'),
    ('/api/create-playlist', ['a']),
])
def test_wrong_shape_json_is_a_400(client, connected, path, body):
    resp = client.post(path, json=body)
    assert resp.status_code == 400
    assert resp.get_json()['error']


def test_predict_missing_features(client, connected):
    resp = client.post('/api/predict', json={'danceability': 0.5})
    assert resp.status_code == 400
    assert 'Missing features' in resp.get_json()['error']


def test_predict_invalid_feature_value(client, connected):
    payload = {k: 'oops' for k in [
        'danceability', 'energy', 'loudness', 'acousticness',
        'instrumentalness', 'tempo', 'liveness',
    ]}
    assert client.post('/api/predict', json=payload).status_code == 400


def test_create_playlist_rejects_non_list(client):
    resp = client.post('/api/create-playlist', json={'track_ids': 'abc'})
    assert resp.status_code == 400


def test_create_playlist_rejects_empty(client):
    assert client.post('/api/create-playlist', json={'track_ids': []}).status_code == 400


def test_create_playlist_rejects_non_string_elements(client):
    resp = client.post('/api/create-playlist', json={'track_ids': [1, 2, 3]})
    assert resp.status_code == 400


def test_ai_generate_requires_prompt(client):
    assert client.post('/api/ai/generate', json={'prompt': '   '}).status_code == 400


def test_ai_save_endpoint_removed(client):
    assert client.post('/api/ai/save', json={'playlist_id': 'x'}).status_code == 404


def test_unknown_route_returns_json_404(client):
    resp = client.get('/api/does-not-exist')
    assert resp.status_code == 404
    assert resp.get_json()['error']


def test_dead_endpoints_removed(client):
    assert client.get('/api/user-data').status_code == 404
    assert client.post('/api/save-discover-weekly').status_code == 404


import json  # noqa: E402
import pathlib  # noqa: E402

_FRONTEND_RANGES = json.loads(
    (pathlib.Path(__file__).parents[2] / 'soundfrnt/src/lib/featureRanges.json').read_text()
)

_VALID_FEATURES = {
    'danceability': 0.5, 'energy': 0.5, 'loudness': -8.0, 'acousticness': 0.2,
    'instrumentalness': 0.0, 'tempo': 120.0, 'liveness': 0.1,
}


def test_predict_rejects_non_finite_values(client, connected):
    body = '{"danceability": Infinity, "energy": NaN, "loudness": -8, "acousticness": 0.2, ' \
           '"instrumentalness": 0, "tempo": 120, "liveness": 0.1}'
    resp = client.post('/api/predict', data=body, content_type='application/json')
    assert resp.status_code == 400


def test_predict_rejects_a_number_too_large_for_a_float(client, connected):
    resp = client.post('/api/predict', json={**_VALID_FEATURES, 'tempo': 10 ** 400})
    assert resp.status_code == 400


def test_predict_rejects_out_of_range_values(client, connected):
    for key, bad in [('danceability', 1.5), ('loudness', 8.0), ('tempo', 1000.0)]:
        resp = client.post('/api/predict', json={**_VALID_FEATURES, key: bad})
        assert resp.status_code == 400, key
        assert key in resp.get_json()['error']


def test_predict_accepts_slider_extremes(client, connected, monkeypatch):
    from server.blueprints import playlist
    monkeypatch.setattr(playlist, 'predict_songs', lambda f, n: ['t1'])
    for t in (0, 1):
        payload = {k: lo + t * (hi - lo) for k, (lo, hi) in _FRONTEND_RANGES.items()}
        assert client.post('/api/predict', json=payload).status_code == 200, t


def test_api_bounds_match_frontend_slider_ranges():
    from server.blueprints.playlist import FEATURE_RANGES
    assert {k: list(v) for k, v in FEATURE_RANGES.items()} == _FRONTEND_RANGES


def _me_raises(monkeypatch, exc):
    from types import SimpleNamespace
    from server.blueprints import auth

    def current_user():
        raise exc

    monkeypatch.setattr(auth, 'get_spotify_client', lambda: SimpleNamespace(current_user=current_user))


def test_spotify_403_is_not_reported_as_an_expired_session(client, monkeypatch):
    from spotipy.exceptions import SpotifyException
    _me_raises(monkeypatch, SpotifyException(403, -1, 'User not registered in the Developer Dashboard'))
    resp = client.get('/api/me')
    assert resp.status_code == 403
    assert 'reconnect' not in resp.get_json()['error'].lower()
    assert 'Developer Dashboard' in resp.get_json()['error']


def test_spotify_401_still_asks_to_reconnect(client, monkeypatch):
    from spotipy.exceptions import SpotifyException
    _me_raises(monkeypatch, SpotifyException(401, -1, 'The access token expired'))
    resp = client.get('/api/me')
    assert resp.status_code == 401
    assert resp.get_json()['error'] == 'Your Spotify session expired. Please reconnect.'


def test_network_error_reaching_spotify_is_a_retryable_503(client, monkeypatch):
    import requests
    _me_raises(monkeypatch, requests.exceptions.ConnectionError('synthetic'))
    resp = client.get('/api/me')
    assert resp.status_code == 503
    assert 'try again' in resp.get_json()['error']


def _expired_session(client):
    with client.session_transaction() as sess:
        sess['token_info'] = {'access_token': 'old', 'refresh_token': 'synthetic', 'expires_at': 0}


def _token_kept(client):
    with client.session_transaction() as sess:
        return 'token_info' in sess


def test_rejected_refresh_token_logs_the_user_out(client, monkeypatch):
    from spotipy.oauth2 import SpotifyOAuth, SpotifyOauthError

    def refresh(self, token):
        raise SpotifyOauthError('error: invalid_grant', error='invalid_grant', error_description='Refresh token revoked')

    monkeypatch.setattr(SpotifyOAuth, 'refresh_access_token', refresh)
    _expired_session(client)
    assert client.get('/api/me').status_code == 401
    assert not _token_kept(client)


def test_temporary_refresh_failures_keep_the_token(client, monkeypatch):
    import requests
    from spotipy.oauth2 import SpotifyOAuth, SpotifyOauthError

    for failure in (SpotifyOauthError('error: <html>503</html>', error='<html>503</html>'),
                    requests.exceptions.ConnectTimeout('synthetic')):
        def refresh(self, token, failure=failure):
            raise failure

        monkeypatch.setattr(SpotifyOAuth, 'refresh_access_token', refresh)
        _expired_session(client)
        resp = client.get('/api/me')
        assert resp.status_code == 503, failure
        assert 'try again' in resp.get_json()['error']
        assert _token_kept(client)


def test_missing_token_gives_a_user_facing_401(client):
    resp = client.get('/api/me')
    assert resp.status_code == 401
    assert resp.get_json()['error'] == 'Connect your Spotify account to continue.'


def test_logout_clears_spotify_token(client):
    with client.session_transaction() as sess:
        sess['token_info'] = {'access_token': 'x', 'refresh_token': 'y', 'expires_at': 9999999999}
    assert client.post('/api/logout').status_code == 200
    with client.session_transaction() as sess:
        assert 'token_info' not in sess


def test_connect_requests_only_needed_scopes(client):
    from urllib.parse import urlparse, parse_qs
    resp = client.get('/api/connect')
    assert resp.status_code == 302
    query = parse_qs(urlparse(resp.headers['Location']).query)
    assert query['scope'] == ['playlist-modify-private playlist-modify-public']


def test_cross_origin_requests_get_no_cors_grant(client):
    resp = client.get('/api/health', headers={'Origin': 'https://evil.test'})
    assert 'Access-Control-Allow-Origin' not in resp.headers
    preflight = client.options('/api/ai/generate', headers={
        'Origin': 'http://localhost:5173', 'Access-Control-Request-Method': 'POST'})
    assert 'Access-Control-Allow-Credentials' not in preflight.headers
