import logging
import secrets

import requests
from flask import Blueprint, after_this_request, redirect, request, session, current_app
from spotipy.oauth2 import SpotifyOauthError

from server.services.spotify import get_spotify_oauth, get_spotify_client, TOKEN_INFO

logger = logging.getLogger(__name__)

auth_bp = Blueprint('auth', __name__, url_prefix='/api')

_OAUTH_STATE = 'oauth_state'
_OAUTH_STATE_PATH = '/api/callback'


@auth_bp.route('/connect')
def connect():
    """Redirect the user to Spotify's authorization page with a CSRF state token.

    The state is kept in a short-lived cookie, not the server-side session store,
    so anonymous visits never write sessions that could evict logged-in ones.
    """
    session.clear()
    state = secrets.token_urlsafe(24)
    response = redirect(get_spotify_oauth().get_authorize_url(state=state))
    response.set_cookie(_OAUTH_STATE, state, max_age=600, path=_OAUTH_STATE_PATH, httponly=True,
                        samesite='Lax', secure=current_app.config['SESSION_COOKIE_SECURE'])
    return response


@auth_bp.route('/callback')
def callback():
    """Handle the Spotify OAuth callback: validate state, store token, redirect.

    On any problem (consent denied, missing/forged state, token-exchange error)
    the user is redirected back to the frontend connect screen with an
    ``?error=`` reason rather than shown a raw error — the OAuth code is
    single-use, so a re-submitted stale code must not 500.
    """
    frontend_url = current_app.config['FRONTEND_URL']
    expected_state = request.cookies.get(_OAUTH_STATE)

    @after_this_request
    def _forget_state(response):
        response.delete_cookie(_OAUTH_STATE, path=_OAUTH_STATE_PATH)
        return response

    # The user denied consent, or Spotify returned an error.
    if request.args.get('error'):
        session.clear()
        return redirect(f'{frontend_url}/connect?error=denied')

    code = request.args.get('code')
    state = request.args.get('state')

    # CSRF / login-fixation guard: the returned state must match what we issued.
    if not code or not expected_state or state != expected_state:
        session.clear()
        return redirect(f'{frontend_url}/connect?error=state')

    session.clear()
    try:
        token_info = get_spotify_oauth().get_access_token(code, check_cache=False)
    except (SpotifyOauthError, requests.RequestException) as exc:
        logger.warning('Spotify token exchange failed: %s', exc)
        return redirect(f'{frontend_url}/connect?error=token')

    session[TOKEN_INFO] = token_info
    current_app.session_interface.regenerate(session)
    return redirect(f'{frontend_url}/choice')


@auth_bp.route('/me')
def me():
    """Return basic info about the authenticated Spotify user.

    ``get_spotify_client()`` raises ``SpotifyAuthError`` (→ 401) and any Spotify
    error becomes a structured response via the central error handlers.
    """
    sp = get_spotify_client()
    user = sp.current_user()
    return {
        'id': user['id'],
        'display_name': user.get('display_name'),
        'images': user.get('images', []),
    }


@auth_bp.route('/logout', methods=['POST'])
def logout():
    session.clear()
    return {'message': 'Disconnected'}
