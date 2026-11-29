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


def test_retry_rate_limit_message_names_retries_not_generations(app, client, monkeypatch):
    app.config['AI_RATE_LIMIT'] = '1 per minute'
    monkeypatch.setattr(ai, 'get_spotify_client', lambda: type('Sp', (), {
        'search': lambda self, **kw: {'tracks': {'items': []}}})())
    songs = {'songs': [{'title': 'T', 'artist': 'A'}]}
    assert client.post('/api/ai/retry', json=songs).status_code == 200
    resp = client.post('/api/ai/retry', json=songs)
    assert resp.status_code == 429
    assert resp.get_json()['error'] == 'Too many search retries. Please wait a bit and try again.'


def test_retry_rejects_wrong_title_by_the_same_artist(client, monkeypatch):
    class Spotify:
        def search(self, **kwargs):
            return {'tracks': {'items': [
                {'id': 'wrong', 'name': 'Different Song', 'artists': [{'name': 'Sample Artist'}]},
            ]}}

    monkeypatch.setattr(ai, 'get_spotify_client', lambda: Spotify())
    response = client.post('/api/ai/retry', json={'songs': [{'title': 'Missing Song', 'artist': 'Sample Artist'}]})
    assert response.get_json()['songs'][0]['status'] == 'not_found'
    assert response.get_json()['songs'][0]['track'] is None
