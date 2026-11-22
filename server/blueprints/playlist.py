import math

from flask import Blueprint, current_app, request, jsonify

from server.services.spotify import get_spotify_client, create_playlist_with_tracks
from server.services.ml import predict_songs, FEATURE_KEYS

playlist_bp = Blueprint('playlist', __name__, url_prefix='/api')

MAX_TRACKS = 10000

# Min/max of each feature among indexed tracks (tempo 0 rows excluded); must equal soundfrnt/src/lib/featureRanges.json.
FEATURE_RANGES = {
    'danceability': (0.0, 1.0),
    'energy': (0.0, 1.0),
    'loudness': (-58.925, 7.234),
    'acousticness': (0.0, 0.996),
    'instrumentalness': (0.0, 1.0),
    'tempo': (30.018, 248.934),
    'liveness': (0.0, 1.0),
}


@playlist_bp.route('/predict', methods=['POST'])
def predict():
    """Accept audio feature sliders and return recommended track IDs.

    A missing model artifact raises ``FileNotFoundError`` (→ 503) and any other
    failure surfaces as a 500 via the central error handlers.
    """
    data = request.get_json(silent=True)
    if not data:
        return {'error': 'Request body must be JSON'}, 400

    missing = [k for k in FEATURE_KEYS if k not in data]
    if missing:
        return {'error': f'Missing features: {missing}'}, 400

    try:
        features = {k: float(data[k]) for k in FEATURE_KEYS}
    except (ValueError, TypeError) as exc:
        return {'error': f'Invalid feature value: {exc}'}, 400

    for key, value in features.items():
        low, high = FEATURE_RANGES[key]
        if not math.isfinite(value) or not low <= value <= high:
            return {'error': f'{key} must be between {low} and {high}'}, 400

    selection = data.get('selection', 'closest')
    if selection not in ('closest', 'variety'):
        return {'error': 'selection must be closest or variety'}, 400
    count = current_app.config['PREDICT_N']
    candidates = list(dict.fromkeys(predict_songs(features, n=count * 3)))
    size = min(count, len(candidates))
    if selection == 'variety' and size > 1:
        song_ids = [candidates[i * (len(candidates) - 1) // (size - 1)] for i in range(size)]
    else:
        song_ids = candidates[:size]
    return jsonify({'recommended_song_ids': song_ids, 'candidate_song_ids': candidates})


def _track_details(track):
    return {
        'id': track['id'],
        'name': track['name'],
        'artist': ', '.join(artist['name'] for artist in track['artists']),
    }


@playlist_bp.route('/tracks', methods=['POST'])
def track_details():
    data = request.get_json(silent=True) or {}
    ids = data.get('track_ids')
    if not isinstance(ids, list) or not ids or len(ids) > MAX_TRACKS:
        return {'error': 'track_ids must be a non-empty list'}, 400
    if not all(isinstance(track_id, str) and track_id for track_id in ids):
        return {'error': 'track_ids must contain only non-empty strings'}, 400
    sp = get_spotify_client()
    tracks, unavailable = [], []
    for start in range(0, len(ids), 50):
        batch = ids[start:start + 50]
        found = sp.tracks(batch)['tracks']
        for track_id, track in zip(batch, found):
            if track:
                tracks.append(_track_details(track))
            else:
                unavailable.append(track_id)
    return {'tracks': tracks, 'unavailable_ids': unavailable}


@playlist_bp.route('/search-tracks', methods=['POST'])
def search_tracks():
    data = request.get_json(silent=True) or {}
    query = data.get('query')
    if not isinstance(query, str) or not query.strip() or len(query) > 200:
        return {'error': 'A search query of up to 200 characters is required'}, 400
    sp = get_spotify_client()
    found = sp.search(q=query.strip(), type='track', limit=10)
    return {'tracks': [_track_details(track) for track in found['tracks']['items']]}


@playlist_bp.route('/create-playlist', methods=['POST'])
def create_playlist():
    """Create a Spotify playlist from a validated list of track IDs."""
    data = request.get_json(silent=True)
    if not data:
        return {'error': 'Request body must be JSON'}, 400

    track_ids = data.get('track_ids')
    name = data.get('name', 'Sound Sculptor Playlist')

    if not isinstance(track_ids, list) or not track_ids:
        return {'error': 'track_ids is required and must be a non-empty list'}, 400
    if not all(isinstance(t, str) and t for t in track_ids):
        return {'error': 'track_ids must contain only non-empty strings'}, 400
    if len(track_ids) > MAX_TRACKS:
        return {'error': f'track_ids exceeds the maximum of {MAX_TRACKS}'}, 400
    if not isinstance(name, str) or not name.strip():
        name = 'Sound Sculptor Playlist'

    sp = get_spotify_client()  # PermissionError -> 401 via the central handler
    playlist = create_playlist_with_tracks(sp, name, track_ids)

    return {
        'playlist_id': playlist['id'],
        'external_url': playlist['external_urls'].get('spotify', ''),
    }
