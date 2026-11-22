from server.blueprints import ai


def test_retry_searches_only_submitted_songs_without_calling_ai(client, monkeypatch):
    queries = []

    class Spotify:
        def search(self, q, **kwargs):
            queries.append(q)
            return {'tracks': {'items': [{'id': 'a', 'name': 'Recovered', 'artists': [{'name': 'Artist'}]}]}}

    monkeypatch.setattr(ai, 'get_spotify_client', lambda: Spotify())
    response = client.post('/api/ai/retry', json={'songs': [{'title': 'Recovered', 'artist': 'Artist'}]})
    assert response.status_code == 200
    assert queries == ['track:Recovered artist:Artist']
    assert response.get_json()['songs'][0]['track']['id'] == 'a'


def test_retry_rejects_empty_input(client):
    assert client.post('/api/ai/retry', json={'songs': []}).status_code == 400
