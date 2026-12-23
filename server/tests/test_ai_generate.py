"""/api/ai/generate with OpenAI and Spotify replaced by fakes.

All model output and search results below are synthetic fixtures.
"""
import json
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest

from server.blueprints import ai


def _track(tid, name, *artists):
    return {'id': tid, 'name': name, 'artists': [{'name': a} for a in artists]}


def _q(title, artist):
    return f'track:{title} artist:{artist}'


def _llm(*songs, name='Test Mix'):
    """Synthetic structured model output."""
    return json.dumps({'playlist_name': name, 'songs': [{'title': t, 'artist': a} for t, a in songs]})


@pytest.fixture
def fakes(app, monkeypatch):
    app.config.update(OPENAI_API_KEY='test-key', OPENAI_MODEL='test-model')
    state = SimpleNamespace(llm_text='', refusal=None, search_results={}, create_calls=[], openai_kwargs=None,
                            client_kwargs=None)

    class FakeOpenAI:
        def __init__(self, **kwargs):
            state.client_kwargs = kwargs
            self.chat = SimpleNamespace(completions=SimpleNamespace(create=self._create))

        def _create(self, **kwargs):
            state.openai_kwargs = kwargs
            msg = SimpleNamespace(content=state.llm_text, refusal=state.refusal)
            return SimpleNamespace(choices=[SimpleNamespace(message=msg, finish_reason='stop')])

    sp = MagicMock()
    def search(q, **_kw):
        result = state.search_results.get(q, [])
        if isinstance(result, Exception):
            raise result
        return {'tracks': {'items': result}}

    sp.search.side_effect = search

    def fake_create(_sp, name, track_ids):
        state.create_calls.append(track_ids)
        return {'id': 'pl1', 'external_urls': {'spotify': 'https://example.test/pl1'}}

    monkeypatch.setattr(ai, 'OpenAI', FakeOpenAI)
    monkeypatch.setattr(ai, 'get_spotify_client', lambda: sp)
    monkeypatch.setattr(ai, 'create_playlist_with_tracks', fake_create, raising=False)
    state.sp = sp
    return state


def test_rejects_top_hit_by_a_different_artist(client, fakes):
    fakes.llm_text = _llm(('Made Up Song', 'Real Artist'), ('Yellow', 'Coldplay'))
    fakes.search_results = {
        _q('Made Up Song', 'Real Artist'): [_track('wrong', 'Made Up', 'Someone Else')],
        _q('Yellow', 'Coldplay'): [_track('cover', 'Yellow', 'Karaoke Band'), _track('real', 'Yellow', 'Coldplay')],
    }
    resp = client.post('/api/ai/generate', json={'prompt': 'x'})
    assert resp.status_code == 200
    assert fakes.create_calls == []
    assert [track['id'] for track in resp.get_json()['tracks']] == ['real']
    assert resp.get_json()['total_matched'] == 1


def test_rejects_wrong_title_even_when_artist_matches(client, fakes):
    fakes.llm_text = _llm(('Missing Song', 'Sample Artist'))
    fakes.search_results = {
        _q('Missing Song', 'Sample Artist'): [_track('wrong', 'Different Song', 'Sample Artist')],
    }
    body = client.post('/api/ai/generate', json={'prompt': 'x'}).get_json()
    assert body['tracks'] == []
    assert body['songs'][0]['status'] == 'not_found'
    assert fakes.create_calls == []


def test_skips_wrong_title_and_accepts_normalized_title_and_artist(client, fakes):
    fakes.llm_text = _llm(('Straße – Café!', 'beyonce'))
    fakes.search_results = {
        _q('Straße – Café!', 'beyonce'): [
            _track('wrong', 'Different Song', 'Beyoncé'),
            _track('right', 'STRASSE CAFE', 'Beyoncé'),
        ],
    }
    body = client.post('/api/ai/generate', json={'prompt': 'x'}).get_json()
    assert [track['id'] for track in body['tracks']] == ['right']
    assert body['songs'][0]['status'] == 'matched'


def test_punctuation_only_titles_do_not_match(client, fakes):
    fakes.llm_text = _llm(('!!!', 'Sample Artist'))
    fakes.search_results = {_q('!!!', 'Sample Artist'): [_track('wrong', '???', 'Sample Artist')]}
    body = client.post('/api/ai/generate', json={'prompt': 'x'}).get_json()
    assert body['tracks'] == []
    assert body['songs'][0]['status'] == 'not_found'


def test_artist_match_ignores_case_and_accents(client, fakes):
    fakes.llm_text = _llm(('Halo', 'beyonce'))
    fakes.search_results = {_q('Halo', 'beyonce'): [_track('h', 'Halo', 'Beyoncé')]}
    assert client.post('/api/ai/generate', json={'prompt': 'x'}).status_code == 200
    assert fakes.create_calls == []


def test_no_verified_matches_returns_empty_draft_without_creating_playlist(client, fakes):
    fakes.llm_text = _llm(('Ghost Song', 'Nobody Real'))
    fakes.search_results = {_q('Ghost Song', 'Nobody Real'): [_track('x', 'Ghost', 'Other')]}
    assert client.post('/api/ai/generate', json={'prompt': 'x'}).status_code == 200
    assert fakes.create_calls == []


def test_invalid_json_from_model_is_502_not_500(client, fakes):
    fakes.llm_text = '{"playlist_name": "cut off mid-'
    resp = client.post('/api/ai/generate', json={'prompt': 'x'})
    assert resp.status_code == 502
    assert 'error' in resp.get_json()


def test_refusal_is_502_with_message(client, fakes):
    fakes.refusal = 'I cannot help with that.'
    resp = client.post('/api/ai/generate', json={'prompt': 'x'})
    assert resp.status_code == 502
    assert fakes.create_calls == []


def test_requests_strict_json_schema_output(client, fakes):
    fakes.llm_text = _llm(('Clocks', 'Coldplay'))
    fakes.search_results = {_q('Clocks', 'Coldplay'): [_track('c', 'Clocks', 'Coldplay')]}
    client.post('/api/ai/generate', json={'prompt': 'x'})
    fmt = fakes.openai_kwargs['response_format']
    assert fmt['type'] == 'json_schema'
    assert fmt['json_schema']['strict'] is True


def test_playlist_name_comes_from_structured_output(client, fakes):
    fakes.llm_text = _llm(('Clocks', 'Coldplay'), name='Rainy Day')
    fakes.search_results = {_q('Clocks', 'Coldplay'): [_track('c', 'Clocks', 'Coldplay')]}
    assert client.post('/api/ai/generate', json={'prompt': 'x'}).get_json()['playlist_name'] == 'Rainy Day'


def test_missing_model_id_is_503_without_calling_openai(app, client, fakes):
    app.config['OPENAI_MODEL'] = None
    assert client.post('/api/ai/generate', json={'prompt': 'x'}).status_code == 503
    assert fakes.openai_kwargs is None


def test_model_and_token_cap_come_from_config(app, client, fakes):
    app.config.update(OPENAI_MODEL='configured-model', OPENAI_MAX_COMPLETION_TOKENS=123)
    fakes.llm_text = _llm(('Clocks', 'Coldplay'))
    fakes.search_results = {_q('Clocks', 'Coldplay'): [_track('c', 'Clocks', 'Coldplay')]}
    client.post('/api/ai/generate', json={'prompt': 'x'})
    assert fakes.openai_kwargs['model'] == 'configured-model'
    assert fakes.openai_kwargs['max_completion_tokens'] == 123


def test_same_track_suggested_twice_is_listed_once(client, fakes):
    fakes.llm_text = _llm(('Clocks', 'Coldplay'), ('Clocks', 'Coldplay'))
    fakes.search_results = {_q('Clocks', 'Coldplay'): [_track('c', 'Clocks', 'Coldplay')]}
    body = client.post('/api/ai/generate', json={'prompt': 'x'}).get_json()
    assert fakes.create_calls == []
    assert [track['id'] for track in body['tracks']] == ['c']
    assert body['total_matched'] == 1


def test_generate_is_rate_limited_with_json_429(app, client, fakes):
    app.config['AI_RATE_LIMIT'] = '2 per minute'
    fakes.llm_text = _llm(('Clocks', 'Coldplay'))
    fakes.search_results = {_q('Clocks', 'Coldplay'): [_track('c', 'Clocks', 'Coldplay')]}
    codes = [client.post('/api/ai/generate', json={'prompt': 'x'}).status_code for _ in range(3)]
    assert codes == [200, 200, 429]
    resp = client.post('/api/ai/generate', json={'prompt': 'x'})
    assert resp.get_json()['error']


def test_search_uses_track_and_artist_filters_with_several_results(client, fakes):
    fakes.llm_text = _llm(('Clocks', 'Coldplay'))
    fakes.search_results = {_q('Clocks', 'Coldplay'): [_track('c', 'Clocks', 'Coldplay')]}
    client.post('/api/ai/generate', json={'prompt': 'x'})
    fakes.sp.search.assert_called_once_with(q='track:Clocks artist:Coldplay', type='track', limit=10)


def test_reports_per_song_status_and_match_rate(client, fakes):
    from spotipy.exceptions import SpotifyException
    fakes.llm_text = _llm(('Clocks', 'Coldplay'), ('Invented Tune', 'Coldplay'), ('Halo', 'Beyonce'))
    fakes.search_results = {
        _q('Clocks', 'Coldplay'): [_track('c', 'Clocks', 'Coldplay')],
        _q('Invented Tune', 'Coldplay'): [_track('y', 'Yellow', 'Coldplay Tribute')],
        _q('Halo', 'Beyonce'): SpotifyException(500, -1, 'boom'),
    }
    body = client.post('/api/ai/generate', json={'prompt': 'x'}).get_json()
    assert [(s['title'], s['status']) for s in body['songs']] == [
        ('Clocks', 'matched'), ('Invented Tune', 'not_found'), ('Halo', 'search_failed')]
    assert body['songs'][1]['track'] is None
    assert body['match_rate'] == 0.333
    assert fakes.create_calls == []


def test_empty_draft_reports_which_songs_were_not_found(client, fakes):
    fakes.llm_text = _llm(('Ghost Song', 'Nobody Real'))
    resp = client.post('/api/ai/generate', json={'prompt': 'x'})
    assert resp.status_code == 200
    body = resp.get_json()
    assert body['match_rate'] == 0
    assert body['songs'] == [{'title': 'Ghost Song', 'artist': 'Nobody Real', 'status': 'not_found', 'track': None}]


def test_artist_must_match_exactly_after_normalization(client, fakes):
    fakes.llm_text = _llm(('One', 'U2'))
    fakes.sp.search.side_effect = lambda q, **_kw: {'tracks': {'items': [_track('t', 'One', 'U2 Tribute Band')]}}
    assert client.post('/api/ai/generate', json={'prompt': 'x'}).get_json()['tracks'] == []


def test_featured_artist_credits_still_match(client, fakes):
    fakes.llm_text = _llm(('Work', 'Rihanna feat. Drake'))
    fakes.search_results = {_q('Work', 'Rihanna feat. Drake'): [_track('w', 'Work', 'Rihanna', 'Drake')]}
    assert client.post('/api/ai/generate', json={'prompt': 'x'}).status_code == 200
    assert fakes.create_calls == []


def test_does_not_send_temperature(client, fakes):
    fakes.llm_text = _llm(('Clocks', 'Coldplay'))
    client.post('/api/ai/generate', json={'prompt': 'x'})
    assert 'temperature' not in fakes.openai_kwargs


def test_openai_client_does_not_retry(client, fakes):
    fakes.llm_text = _llm(('Clocks', 'Coldplay'))
    client.post('/api/ai/generate', json={'prompt': 'x'})
    assert fakes.client_kwargs['max_retries'] == 0
    assert fakes.client_kwargs['timeout'] == 30


def test_network_error_on_one_search_keeps_the_rest_of_the_generation(client, fakes):
    import requests
    fakes.llm_text = _llm(('Clocks', 'Coldplay'), ('Halo', 'Beyonce'), ('Yellow', 'Coldplay'))
    fakes.search_results = {
        _q('Clocks', 'Coldplay'): [_track('c', 'Clocks', 'Coldplay')],
        _q('Halo', 'Beyonce'): requests.exceptions.ReadTimeout('synthetic'),
        _q('Yellow', 'Coldplay'): [_track('y', 'Yellow', 'Coldplay')],
    }
    resp = client.post('/api/ai/generate', json={'prompt': 'x'})
    assert resp.status_code == 200
    assert [s['status'] for s in resp.get_json()['songs']] == ['matched', 'search_failed', 'matched']


def test_spotify_429_stops_the_remaining_searches(client, fakes):
    from spotipy.exceptions import SpotifyException
    songs = [(f'Song {i}', 'Artist') for i in range(5)]
    fakes.llm_text = _llm(*songs)
    fakes.search_results = {_q(*songs[0]): [_track('s0', 'Song 0', 'Artist')],
                            _q(*songs[1]): SpotifyException(429, -1, 'Too many requests')}
    resp = client.post('/api/ai/generate', json={'prompt': 'x'})
    assert resp.status_code == 200
    assert fakes.sp.search.call_count == 2
    assert [s['status'] for s in resp.get_json()['songs']] == ['matched'] + ['search_failed'] * 4


def test_generation_searches_at_most_30_songs(client, fakes):
    fakes.llm_text = _llm(*[(f'Song {i}', 'Artist') for i in range(40)])
    body = client.post('/api/ai/generate', json={'prompt': 'x'}).get_json()
    assert fakes.sp.search.call_count == ai.MAX_SONGS == 30
    assert body['total_requested'] == 30


def test_alternatives_ask_for_five_songs_and_search_at_most_five(client, fakes):
    fakes.llm_text = _llm(*[(f'Similar {i}', 'Artist') for i in range(8)])
    fakes.search_results = {_q('Similar 0', 'Artist'): [_track('a0', 'Similar 0', 'Artist')]}
    resp = client.post('/api/ai/alternatives', json={'title': 'Ghost Song', 'artist': 'Nobody Real'})
    assert resp.status_code == 200
    assert fakes.sp.search.call_count == ai.ALTERNATIVES == 5
    system, user = (m['content'] for m in fakes.openai_kwargs['messages'])
    assert 'exactly 5 ' in system
    assert 'Ghost Song' in user and 'Nobody Real' in user
    assert resp.get_json()['tracks'] == [{'id': 'a0', 'name': 'Similar 0', 'artist': 'Artist'}]


def test_alternatives_reject_a_missing_song(client, fakes):
    assert client.post('/api/ai/alternatives', json={'title': 'Only a title'}).status_code == 400
    assert fakes.openai_kwargs is None


def test_alternatives_do_not_use_up_the_generation_limit(app, client, fakes):
    app.config['AI_RATE_LIMIT'] = '1 per minute'
    fakes.llm_text = _llm(('Clocks', 'Coldplay'))
    assert client.post('/api/ai/generate', json={'prompt': 'x'}).status_code == 200
    assert client.post('/api/ai/alternatives', json={'title': 'T', 'artist': 'A'}).status_code == 200
    assert client.post('/api/ai/alternatives', json={'title': 'T', 'artist': 'A'}).status_code == 429


@pytest.mark.parametrize('suggested, credited', [
    (('Mrs. Robinson', 'Simon and Garfunkel'), ('Mrs. Robinson', 'Simon & Garfunkel')),
    (('Dog Days Are Over', 'Florence and the Machine'), ('Dog Days Are Over', 'Florence + The Machine')),
    (('September', 'Earth, Wind and Fire'), ('September', 'Earth, Wind & Fire')),
    (('Rock & Roll', 'Led Zeppelin'), ('Rock and Roll', 'Led Zeppelin')),
])
def test_and_ampersand_and_plus_are_equivalent(client, fakes, suggested, credited):
    fakes.llm_text = _llm(suggested)
    fakes.search_results = {_q(*suggested): [_track('t', *credited)]}
    body = client.post('/api/ai/generate', json={'prompt': 'x'}).get_json()
    assert body['songs'][0]['status'] == 'matched'


@pytest.mark.parametrize('suggested, credited', [
    ('You and I', 'You I'),
    ('You & I', 'You I'),
    ('You I', 'You + I'),
])
def test_conjunction_is_not_dropped_from_title_matching(client, fakes, suggested, credited):
    fakes.llm_text = _llm((suggested, 'Sample Artist'))
    fakes.search_results = {_q(suggested, 'Sample Artist'): [_track('wrong', credited, 'Sample Artist')]}
    body = client.post('/api/ai/generate', json={'prompt': 'x'}).get_json()
    assert body['tracks'] == []
    assert body['songs'][0]['status'] == 'not_found'


@pytest.mark.parametrize('suggested, credited', [
    ('You and I', 'You & I'),
    ('You + I', 'You and I'),
    ('Rock & Roll', 'Rock + Roll'),
])
def test_conjunction_variants_still_match_titles(client, fakes, suggested, credited):
    fakes.llm_text = _llm((suggested, 'Sample Artist'))
    fakes.search_results = {_q(suggested, 'Sample Artist'): [_track('right', credited, 'Sample Artist')]}
    body = client.post('/api/ai/generate', json={'prompt': 'x'}).get_json()
    assert [track['id'] for track in body['tracks']] == ['right']


def test_generation_reports_overlong_metadata_without_searching_or_truncating(client, fakes):
    long_title = 'x' * 201
    fakes.llm_text = _llm((long_title, 'Artist'), ('Recovered', 'Artist'))
    fakes.search_results = {_q('Recovered', 'Artist'): [_track('right', 'Recovered', 'Artist')]}
    body = client.post('/api/ai/generate', json={'prompt': 'x'}).get_json()
    assert [song['status'] for song in body['songs']] == ['invalid_metadata', 'matched']
    assert body['songs'][0]['title'] == long_title
    fakes.sp.search.assert_called_once_with(q=_q('Recovered', 'Artist'), type='track', limit=10)


def test_slow_searches_stop_before_the_worker_timeout(client, fakes, monkeypatch):
    clock = SimpleNamespace(now=0)
    monkeypatch.setattr(ai, 'time', SimpleNamespace(monotonic=lambda: clock.now))

    def slow_search(**_kwargs):
        clock.now += 25
        return {'tracks': {'items': [_track('s', 'Song 0', 'Artist')]}}

    fakes.sp.search.side_effect = slow_search
    fakes.llm_text = _llm(*[(f'Song {i}', 'Artist') for i in range(5)])
    resp = client.post('/api/ai/generate', json={'prompt': 'x'})
    assert resp.status_code == 200
    assert fakes.sp.search.call_count == 3
    assert [s['status'] for s in resp.get_json()['songs']] == [
        'matched', 'not_found', 'not_found', 'search_failed', 'search_failed']


@pytest.mark.parametrize('listed, matches', [
    ('Heroes - 2017 Remaster', True),
    ('Heroes - Remastered 2009', True),
    ('Heroes (Remastered)', True),
    ('Heroes (feat. Someone Else)', True),
    ('Heroes - Live', False),
    ('Heroes - Live; 2017 Remaster', False),
    ('Heroes (Someone Remix)', False),
    ('Heroes (With Me)', False),
])
def test_only_labels_for_the_same_recording_are_ignored(listed, matches):
    hit = _track('h', listed, 'David Bowie')
    assert bool(ai._pick_matching_track([hit], 'Heroes', 'David Bowie')) is matches


def test_an_exact_title_wins_over_an_earlier_remaster():
    remaster, exact = _track('r', 'Heroes - 2017 Remaster', 'David Bowie'), _track('e', 'Heroes', 'David Bowie')
    assert ai._pick_matching_track([remaster, exact], 'Heroes', 'David Bowie') is exact


@pytest.mark.parametrize('credited, matches', [
    (('JAY-Z', 'Kanye West'), True),
    (('JAY-Z',), False),
])
def test_artists_joined_by_and_must_all_be_credited(credited, matches):
    hit = _track('o', 'Otis', *credited)
    assert bool(ai._pick_matching_track([hit], 'Otis', 'Jay-Z and Kanye West')) is matches
