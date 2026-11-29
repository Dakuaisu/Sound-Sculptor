"""Centralized error handling.

Maps the exceptions raised by the Spotify / OpenAI integrations and the rest of
the app to consistent JSON responses so the frontend always receives a
``{"error": ...}`` body (the shape ``soundfrnt/src/services/api.js`` expects)
instead of an HTML stack trace.

Registering these here means individual route handlers can simply call
``get_spotify_client()`` — which raises ``SpotifyAuthError`` when there is no
usable session token — without repeating ``try/except`` blocks everywhere.
"""
import logging

import requests
from flask import jsonify, request
from werkzeug.exceptions import HTTPException
from spotipy.exceptions import SpotifyException
from spotipy.oauth2 import SpotifyOauthError

from server.services.ml import IndexNotFoundError, ModelArtifactError
from server.services.spotify import NOT_CONNECTED, SESSION_EXPIRED, SpotifyAuthError, SpotifyUnavailableError

logger = logging.getLogger(__name__)

SPOTIFY_FORBIDDEN = ('Spotify refused this request. While this app is in development mode, only Spotify '
                     'accounts that its owner added in the Spotify Developer Dashboard can use it.')


def register_error_handlers(app):
    """Attach JSON error handlers to the Flask app."""

    @app.errorhandler(SpotifyAuthError)
    def _not_authenticated(exc):
        return jsonify(error=str(exc) or NOT_CONNECTED), 401

    @app.errorhandler(SpotifyUnavailableError)
    def _spotify_unavailable(exc):
        logger.warning('Spotify is temporarily unavailable: %s', exc.__cause__ or exc)
        return jsonify(error=str(exc)), 503

    @app.errorhandler(requests.RequestException)
    def _spotify_unreachable(exc):
        logger.warning('Could not reach Spotify: %s', exc)
        return jsonify(error='Could not reach Spotify. Please try again.'), 503

    @app.errorhandler(IndexNotFoundError)
    def _missing_artifact(exc):
        logger.error('%s. Build it with: python scripts/build_index.py', exc)
        return jsonify(error="The track index hasn't been built on this server, so "
                             'slider-based playlists are unavailable.'), 503

    @app.errorhandler(ModelArtifactError)
    def _mismatched_artifacts(exc):
        logger.error('Model artifacts are inconsistent: %s', exc)
        return jsonify(error='The recommendation model is not available'), 503

    @app.errorhandler(SpotifyException)
    def _spotify(exc):
        status = getattr(exc, 'http_status', None) or 502
        if status == 401:
            return jsonify(error=SESSION_EXPIRED), 401
        if status == 403:
            logger.warning('Spotify refused the request (403): %s', exc)
            return jsonify(error=SPOTIFY_FORBIDDEN), 403
        if status == 429:
            return jsonify(error='Spotify is rate limiting requests. Please try again shortly.'), 429
        logger.warning('Spotify API error (%s): %s', status, exc)
        return jsonify(error='Spotify request failed. Please try again.'), 502

    @app.errorhandler(SpotifyOauthError)
    def _spotify_oauth(exc):
        logger.warning('Spotify OAuth error: %s', exc)
        return jsonify(error='Spotify authorization failed. Please reconnect.'), 401

    @app.errorhandler(404)
    def _not_found(_exc):
        return jsonify(error='Not found'), 404

    @app.errorhandler(429)
    def _too_many_requests(_exc):
        what = {'ai.retry_search': 'search retries', 'ai.alternatives': 'requests for alternatives'}
        return jsonify(error=f"Too many {what.get(request.endpoint, 'playlist generations')}. "
                             'Please wait a bit and try again.'), 429

    @app.errorhandler(405)
    def _method_not_allowed(_exc):
        return jsonify(error='Method not allowed'), 405

    @app.errorhandler(Exception)
    def _unexpected(exc):
        # Let Flask format known HTTP errors (and surface the debugger in dev).
        if isinstance(exc, HTTPException):
            return exc
        if app.debug:
            raise exc
        logger.exception('Unhandled exception')
        return jsonify(error='Internal server error'), 500
