from server.blueprints import playlist


def test_track_metadata_preserves_order_and_skips_unavailable(client, monkeypatch):
    class Spotify:
        def tracks(self, ids):
            assert ids == ['a', 'missing', 'b']
            return {'tracks': [
                {'id': 'a', 'name': 'First', 'artists': [{'name': 'Artist A'}]},
                None,
                {'id': 'b', 'name': 'Second', 'artists': [{'name': 'Artist B'}]},
            ]}

    monkeypatch.setattr(playlist, 'get_spotify_client', lambda: Spotify())
    response = client.post('/api/tracks', json={'track_ids': ['a', 'missing', 'b']})
    assert response.status_code == 200
    assert response.get_json() == {'tracks': [
        {'id': 'a', 'name': 'First', 'artist': 'Artist A'},
        {'id': 'b', 'name': 'Second', 'artist': 'Artist B'},
    ], 'unavailable_ids': ['missing']}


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


def test_variety_spreads_selection_across_a_larger_ranked_pool(app, client, monkeypatch):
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
