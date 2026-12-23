import json
import logging
import re
import time
import unicodedata

import requests
from flask import Blueprint, request, current_app
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from openai import OpenAI, OpenAIError
from spotipy.exceptions import SpotifyException

from server.services.spotify import get_spotify_client

logger = logging.getLogger(__name__)

ai_bp = Blueprint('ai', __name__, url_prefix='/api/ai')
limiter = Limiter(key_func=get_remote_address)

MAX_PROMPT_LEN = 500
MAX_SONGS = 30
MAX_METADATA_LEN = 200
ALTERNATIVES = 5
SEARCH_LIMIT = 10  # Spotify's maximum for /search
# Seconds. With the 30 s OpenAI call this must stay under gunicorn's 120 s worker timeout.
SEARCH_BUDGET = 60
_CREDIT_SEPARATORS = re.compile(r'\s*(?:,|&|\bfeat\.?|\bft\.?|\bfeaturing\b|\bwith\b|\sx\s)\s*', re.IGNORECASE)
_REMASTER = r'(?:\d{4}\s+)?(?:digital(?:ly)?\s+)?remaster(?:ed)?(?:\s+\d{4})?(?:\s+version)?'
# Spotify title labels that don't change the recording. Live, remix, acoustic etc. must still match exactly.
_TITLE_LABEL = re.compile(
    rf'\s*[(\[]\s*(?:feat\.?|ft\.?|featuring)\s[^)\]]*[)\]]|\s*[(\[]\s*{_REMASTER}\s*[)\]]|\s+[-–]\s+{_REMASTER}\s*$',
    re.IGNORECASE)
_AND = re.compile(r'&|\+|\band\b', re.IGNORECASE)


def _fold(text: str) -> str:
    decomposed = unicodedata.normalize('NFKD', text)
    return ''.join(c for c in decomposed if c.isalnum()).casefold()


def _norm(name: str) -> str:
    """Case-, accent- and punctuation-insensitive form; '&', '+' and the word 'and' are equivalent."""
    return _fold(_AND.sub('and', name))


def _artist_names(artist: str) -> set[str]:
    """Normalized forms of a credited artist string, whole and split on feat./&/, credits."""
    parts = [artist, *_CREDIT_SEPARATORS.split(artist)]
    return {n for n in (_norm(p) for p in parts) if n}


def _credits_match(artist: str, track: dict) -> bool:
    credited = {_norm(a.get('name', '')) for a in track.get('artists', [])}
    if _artist_names(artist) & credited:
        return True
    # "and" is often part of one act's name, so splitting on it requires every part to be credited.
    parts = {_norm(p) for p in re.split(r'\band\b|,|&', artist, flags=re.IGNORECASE)} - {''}
    return len(parts) > 1 and parts <= credited


def _pick_matching_track(items: list[dict], title: str, artist: str) -> dict | None:
    """Return the first search hit matching the suggested title and credited artist, or None.

    The model can name songs that don't exist; Spotify search still returns
    *something*, so an unverified hit would silently add an unrelated song.
    """
    by_artist = [t for t in items if _credits_match(artist or '', t)]
    # Prefer the exact title over a remaster or "(feat. ...)" listing of the same song.
    for form in (_norm, lambda name: _norm(_TITLE_LABEL.sub('', name))):
        wanted_title = form(title)
        for track in by_artist:
            if wanted_title and form(track.get('name', '')) == wanted_title:
                return track
    return None


def _match_songs(sp, songs: list[dict]) -> list[dict]:
    """Look up each song and report its match, search failure, or invalid metadata.

    After a 429, or once SEARCH_BUDGET is spent, the remaining songs are reported
    as search_failed without searching.
    """
    results = []
    rate_limited = False
    deadline = time.monotonic() + SEARCH_BUDGET
    for song in songs:
        title, artist = song.get('title', '').strip(), song.get('artist', '').strip()
        entry = {'title': title, 'artist': artist, 'status': 'not_found', 'track': None}
        results.append(entry)
        if not title or not artist:
            continue
        if len(title) > MAX_METADATA_LEN or len(artist) > MAX_METADATA_LEN:
            entry['status'] = 'invalid_metadata'
            continue
        if rate_limited or time.monotonic() >= deadline:
            entry['status'] = 'search_failed'
            continue
        try:
            found = sp.search(q=f'track:{title} artist:{artist}', type='track', limit=SEARCH_LIMIT)
        except (SpotifyException, requests.RequestException) as exc:
            logger.warning('Spotify search failed for %r by %r: %s', title, artist, exc)
            entry['status'] = 'search_failed'
            rate_limited = getattr(exc, 'http_status', None) == 429
            continue
        track = _pick_matching_track(found.get('tracks', {}).get('items', []), title, artist)
        if track:
            entry['status'] = 'matched'
            entry['track'] = {
                'id': track['id'],
                'name': track['name'],
                'artist': ', '.join(a['name'] for a in track['artists']),
            }
    return results


PLAYLIST_SCHEMA = {
    'name': 'playlist',
    'strict': True,
    'schema': {
        'type': 'object',
        'properties': {
            'playlist_name': {'type': 'string'},
            'songs': {
                'type': 'array',
                'items': {
                    'type': 'object',
                    'properties': {'title': {'type': 'string'}, 'artist': {'type': 'string'}},
                    'required': ['title', 'artist'],
                    'additionalProperties': False,
                },
            },
        },
        'required': ['playlist_name', 'songs'],
        'additionalProperties': False,
    },
}


def _songs_from_payload(payload) -> list[dict]:
    """Keep only well-formed {title, artist} entries; the schema is enforced, but never trust it blindly."""
    songs = payload.get('songs') if isinstance(payload, dict) else None
    if not isinstance(songs, list):
        return []
    return [
        {'title': s['title'].strip(), 'artist': s['artist'].strip()}
        for s in songs
        if isinstance(s, dict) and isinstance(s.get('title'), str) and isinstance(s.get('artist'), str)
        and s['title'].strip() and s['artist'].strip()
    ]


@ai_bp.route('/retry', methods=['POST'])
@limiter.limit(lambda: current_app.config['AI_RATE_LIMIT'])
def retry_search():
    songs = _songs_from_payload(request.get_json(silent=True))
    if not songs or len(songs) > MAX_SONGS:
        return {'error': 'Provide between 1 and 30 valid songs'}, 400
    return {'songs': _match_songs(get_spotify_client(), songs)}


def _ai_unconfigured():
    if current_app.config.get('OPENAI_API_KEY') and current_app.config.get('OPENAI_MODEL'):
        return None
    logger.error('AI generation needs OPENAI_API_KEY and OPENAI_MODEL to be set')
    return {'error': 'AI playlist generation is not configured'}, 503


def _suggest(instructions: str, request_text: str):
    """Ask the model for songs; returns ``(payload, None)`` or ``(None, error response)``."""
    try:
        # No SDK retries: retried 30 s calls would not fit gunicorn's 120 s worker timeout.
        client = OpenAI(api_key=current_app.config['OPENAI_API_KEY'], timeout=30, max_retries=0)
        completion = client.chat.completions.create(
            model=current_app.config['OPENAI_MODEL'],
            messages=[
                {'role': 'system', 'content': instructions},
                {'role': 'user', 'content': request_text},
            ],
            max_completion_tokens=current_app.config['OPENAI_MAX_COMPLETION_TOKENS'],
            response_format={'type': 'json_schema', 'json_schema': PLAYLIST_SCHEMA},
        )
    except OpenAIError as exc:
        logger.warning('OpenAI request failed: %s', exc)
        return None, ({'error': 'The AI service is unavailable right now. Please try again.'}, 502)

    message = completion.choices[0].message if completion.choices else None
    if message is None or message.refusal:
        logger.warning('AI declined the request: %s', getattr(message, 'refusal', None))
        return None, ({'error': "The AI couldn't create a playlist for that prompt. Try a different one."}, 502)
    try:
        payload = json.loads(message.content or '')
    except json.JSONDecodeError:
        # e.g. finish_reason == 'length' cuts the JSON off mid-way.
        logger.warning('AI returned invalid JSON (finish_reason=%s)', completion.choices[0].finish_reason)
        return None, ({'error': 'Could not read the AI recommendations. Try a different prompt.'}, 502)

    if not _songs_from_payload(payload):
        logger.warning('AI response contained no usable songs')
        return None, ({'error': 'Could not read the AI recommendations. Try a different prompt.'}, 502)
    return payload, None


@ai_bp.route('/alternatives', methods=['POST'])
@limiter.limit(lambda: current_app.config['AI_RATE_LIMIT'])
def alternatives():
    """Suggest up to ``ALTERNATIVES`` songs similar to one that was not found; nothing is added."""
    songs = _songs_from_payload({'songs': [request.get_json(silent=True)]})
    if not songs:
        return {'error': 'Provide the title and artist of one song'}, 400
    if len(songs[0]['title']) > MAX_METADATA_LEN or len(songs[0]['artist']) > MAX_METADATA_LEN:
        return {'error': f'Song title and artist must each be {MAX_METADATA_LEN} characters or fewer'}, 400
    unconfigured = _ai_unconfigured()
    if unconfigured:
        return unconfigured

    sp = get_spotify_client()  # SpotifyAuthError -> 401 via the central handler
    payload, error = _suggest(
        f'You are a music recommendation assistant. Recommend exactly {ALTERNATIVES} real, released songs '
        'that exist on Spotify and are similar to the song the user names, each with its primary credited '
        'artist. Do not include the named song itself. Also suggest a short playlist name.',
        f'Suggest songs similar to "{songs[0]["title"]}" by {songs[0]["artist"]}.',
    )
    if error:
        return error
    statuses = _match_songs(sp, _songs_from_payload(payload)[:ALTERNATIVES])
    tracks = list({e['track']['id']: e['track'] for e in statuses if e['status'] == 'matched'}.values())
    return {'tracks': tracks, 'songs': statuses}


@ai_bp.route('/generate', methods=['POST'])
@limiter.limit(lambda: current_app.config['AI_RATE_LIMIT'])
def generate():
    """Generate a playlist via OpenAI based on a text prompt."""
    data = request.get_json(silent=True)
    prompt = data.get('prompt') if isinstance(data, dict) else None
    if not isinstance(prompt, str) or not prompt.strip():
        return {'error': 'A non-empty prompt is required'}, 400

    prompt = prompt.strip()
    if len(prompt) > MAX_PROMPT_LEN:
        return {'error': f'Prompt must be {MAX_PROMPT_LEN} characters or fewer'}, 400
    unconfigured = _ai_unconfigured()
    if unconfigured:
        return unconfigured

    sp = get_spotify_client()  # SpotifyAuthError -> 401 via the central handler
    payload, error = _suggest(
        'You are a music recommendation assistant. Given a description, '
        'recommend 10-30 real, released songs that exist on Spotify, each with '
        'its primary credited artist, and suggest a creative playlist name.',
        f'Create a playlist that fits: {prompt}',
    )
    if error:
        return error
    songs = _songs_from_payload(payload)[:MAX_SONGS]
    playlist_name = str(payload.get('playlist_name') or '').strip() or 'AI Generated Playlist'

    statuses = _match_songs(sp, songs)
    matched_tracks = []
    for entry in statuses:
        if entry['status'] == 'matched' and entry['track']['id'] not in {t['id'] for t in matched_tracks}:
            matched_tracks.append(entry['track'])
    matched_songs = sum(e['status'] == 'matched' for e in statuses)
    match_summary = {'songs': statuses, 'match_rate': round(matched_songs / len(statuses), 3)}

    result = {
        'playlist_name': playlist_name,
        'tracks': matched_tracks,
        'total_matched': len(matched_tracks),
        'total_requested': len(songs),
        **match_summary,
    }

    return result
