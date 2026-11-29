from unittest.mock import MagicMock, call

from spotipy.exceptions import SpotifyException

from server.blueprints import playlist

FIRST, SECOND, MISSING = 'synthFirst000000000000', 'synthSecond00000000000', 'synthMissing0000000000'


def _lookup_client():
    # spec= makes a call to tracks() (GET /tracks?ids=, removed for Development Mode apps) fail.
    sp = MagicMock(spec=['track'])
    catalog = {
        FIRST: {'id': FIRST, 'name': 'First', 'artists': [{'name': 'Artist A'}]},
        SECOND: {'id': SECOND, 'name': 'Second', 'artists': [{'name': 'Artist B'}]},
    }

    def track(track_id):
        if track_id not in catalog:
            raise SpotifyException(404, -1, 'Non existing id')
        return catalog[track_id]

    sp.track.side_effect = track
    return sp


def test_track_metadata_preserves_order_and_skips_unavailable(client, monkeypatch):
    sp = _lookup_client()
    monkeypatch.setattr(playlist, 'get_spotify_client', lambda: sp)
    response = client.post('/api/tracks', json={'track_ids': [FIRST, MISSING, SECOND]})
    assert response.status_code == 200
    assert response.get_json() == {'tracks': [
        {'id': FIRST, 'name': 'First', 'artist': 'Artist A'},
        {'id': SECOND, 'name': 'Second', 'artist': 'Artist B'},
    ], 'unavailable_ids': [MISSING]}
    assert sp.track.call_args_list == [call(FIRST), call(MISSING), call(SECOND)]


def test_track_metadata_rejects_more_lookups_than_one_request_allows(client, monkeypatch):
    sp = _lookup_client()
    monkeypatch.setattr(playlist, 'get_spotify_client', lambda: sp)
    ids = [f'{i:022d}' for i in range(playlist.MAX_TRACK_LOOKUPS + 1)]
    assert client.post('/api/tracks', json={'track_ids': ids}).status_code == 400
    assert sp.track.call_count == 0


def test_track_metadata_surfaces_other_spotify_errors(client, monkeypatch):
    sp = MagicMock(spec=['track'])
    sp.track.side_effect = SpotifyException(503, -1, 'Service unavailable')
    monkeypatch.setattr(playlist, 'get_spotify_client', lambda: sp)
    response = client.post('/api/tracks', json={'track_ids': [FIRST, SECOND]})
    assert response.status_code == 502
    assert sp.track.call_count == 1


def test_malformed_track_ids_are_rejected_before_any_spotify_call(client, monkeypatch):
    sp = MagicMock()
    monkeypatch.setattr(playlist, 'get_spotify_client', lambda: sp)
    for path in ('/api/tracks', '/api/create-playlist'):
        for bad in ('not a valid id!', FIRST[:-1], FIRST + 'x', f'spotify:track:{FIRST}'):
            assert client.post(path, json={'track_ids': [FIRST, bad]}).status_code == 400, (path, bad)
    assert sp.mock_calls == []


def test_replacement_search_returns_explicit_choices(client, monkeypatch):
    class Spotify:
        def search(self, **kwargs):
            assert kwargs['q'] == 'First Artist'
            return {'tracks': {'items': [
                {'id': 'x', 'name': 'A replacement', 'artists': [{'name': 'Artist'}]},
            ]}}

    monkeypatch.setattr(playlist, 'get_spotify_client', lambda: Spotify())
    response = client.post('/api/search-tracks', json={'query': 'First Artist'})
    assert response.status_code == 200
    assert response.get_json()['tracks'] == [{'id': 'x', 'name': 'A replacement', 'artist': 'Artist'}]


def test_variety_spreads_selection_across_a_larger_ranked_pool(app, client, connected, monkeypatch):
    app.config['PREDICT_N'] = 3
    calls = []

    def predict(features, n):
        calls.append(n)
        return list('abcdefghi')

    monkeypatch.setattr(playlist, 'predict_songs', predict)
    features = {'danceability': 0.5, 'energy': 0.5, 'loudness': -8,
                'acousticness': 0.5, 'instrumentalness': 0.5, 'tempo': 120, 'liveness': 0.5}
    closest = client.post('/api/predict', json={**features, 'selection': 'closest'}).get_json()
    variety = client.post('/api/predict', json={**features, 'selection': 'variety'}).get_json()
    assert calls == [9, 9]
    assert closest['recommended_song_ids'] == ['a', 'b', 'c']
    assert variety['recommended_song_ids'] == ['a', 'e', 'i']
    assert variety['candidate_song_ids'] == list('abcdefghi')
