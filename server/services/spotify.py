import logging
import time

import requests
import spotipy
from flask import session, current_app
from spotipy.oauth2 import SpotifyOAuth, SpotifyOauthError
from spotipy.cache_handler import MemoryCacheHandler
from urllib3.util.retry import Retry

TOKEN_INFO = 'token_info'
OAUTH_TIMEOUT = 10
NOT_CONNECTED = 'Connect your Spotify account to continue.'
SESSION_EXPIRED = 'Your Spotify session expired. Please reconnect.'

logger = logging.getLogger(__name__)


class SpotifyAuthError(Exception):
    pass


class SpotifyUnavailableError(Exception):
    pass


def get_spotify_oauth():
    cfg = current_app.config

    # Use an in-memory cache handler so spotipy never writes a `.cache` token
    # file to disk. Passing cache_path=None does NOT disable caching — spotipy
    # falls back to a default CacheFileHandler that writes `.cache` in the CWD.
    return SpotifyOAuth(
        client_id=cfg['SPOTIFY_CLIENT_ID'],
        client_secret=cfg['SPOTIFY_CLIENT_SECRET'],
        redirect_uri=cfg['SPOTIFY_REDIRECT_URI'],
        scope=cfg['SPOTIFY_SCOPES'],
        cache_handler=MemoryCacheHandler(),
        requests_timeout=OAUTH_TIMEOUT,
    )


def get_token():
    """Return a valid Spotify token dict from the session, refreshing if needed.

    Raises ``SpotifyAuthError`` (→ 401, reconnect) when no usable token exists or
    Spotify rejects the refresh token. A temporary refresh failure (5xx, 429,
    network) keeps the stored token and raises ``SpotifyUnavailableError`` or a
    ``requests`` exception (→ 503, retry).
    """
    token_info = session.get(TOKEN_INFO)
    if not token_info:
        raise SpotifyAuthError(NOT_CONNECTED)

    expires_at = token_info.get('expires_at', 0)
    if expires_at - int(time.time()) < 60:
        refresh_token = token_info.get('refresh_token')
        if not refresh_token:
            session.pop(TOKEN_INFO, None)
            raise SpotifyAuthError(SESSION_EXPIRED)
        try:
            token_info = get_spotify_oauth().refresh_access_token(refresh_token)
        except SpotifyOauthError as exc:
            if exc.error != 'invalid_grant':
                raise SpotifyUnavailableError('Could not refresh your Spotify session. Please try again.') from exc
            session.pop(TOKEN_INFO, None)
            raise SpotifyAuthError(SESSION_EXPIRED) from exc
        session[TOKEN_INFO] = token_info

    return token_info


def _api_session():
    # spotipy's own session re-sends POSTs on 5xx and sleeps on Retry-After for up to six hours.
    retry = Retry(total=2, read=False, allowed_methods=frozenset(['GET']), status_forcelist=(500, 502, 503, 504),
                  backoff_factor=0.3, respect_retry_after_header=False, raise_on_status=False)
    api_session = requests.Session()
    api_session.mount('https://', requests.adapters.HTTPAdapter(max_retries=retry))
    return api_session


def get_spotify_client():
    """Return an authenticated ``spotipy.Spotify`` client for the session user."""
    token_info = get_token()
    access_token = token_info.get('access_token')
    if not access_token:
        raise SpotifyAuthError(NOT_CONNECTED)
    return spotipy.Spotify(auth=access_token, requests_session=_api_session())


def create_playlist_with_tracks(sp, name, track_ids):
    """Create a playlist and add ``track_ids``, chunked to Spotify's
    100-tracks-per-request limit.

    Both flows save through ``/api/create-playlist``, the only caller; AI
    generation returns a draft and creates nothing.
    """
    # /me/playlists and /playlists/{id}/items: the /users/{id}/playlists and
    # /playlists/{id}/tracks paths are removed for new Development Mode apps.
    playlist = sp.current_user_playlist_create(name, public=False)
    uris = [f'spotify:track:{tid}' for tid in dict.fromkeys(track_ids)]
    try:
        for i in range(0, len(uris), 100):
            sp.playlist_add_items(playlist['id'], uris[i:i + 100])
    except Exception:
        _remove_playlist(sp, playlist['id'])
        raise
    return playlist


def _remove_playlist(sp, playlist_id):
    # spotipy 2.26 has no public wrapper for DELETE /me/library with a playlist
    # URI, and DELETE /playlists/{id}/followers is removed for new Dev Mode apps.
    try:
        sp._delete('me/library', uris=f'spotify:playlist:{playlist_id}')
    except Exception:
        logger.exception('Could not remove partially created playlist %s', playlist_id)
