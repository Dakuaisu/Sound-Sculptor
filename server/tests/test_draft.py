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
