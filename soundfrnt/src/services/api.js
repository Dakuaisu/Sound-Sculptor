import { shouldReconnect } from '../lib/auth.js'
import useStore from '../stores/useStore.js'

const API_BASE = '/api'

class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`
  const authVersion = useStore.getState().authVersion
  const config = {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    ...options,
  }

  const response = await fetch(url, config)
  const data = await response.json().catch(() => null)
  const auth = useStore.getState()
  if (auth.authVersion !== authVersion) throw new DOMException('Session changed', 'AbortError')

  if (!response.ok) {
    if (!config.signal?.aborted && shouldReconnect(response.status, endpoint, auth.isAuthenticated)) {
      auth.requireReconnect()
    }
    const message = data?.error || `Request failed with status ${response.status}`
    throw new ApiError(message, response.status)
  }

  return data
}

export const api = {
  // Auth
  getUser: (signal) => request('/me', { signal }),
  logout: () => request('/logout', { method: 'POST' }),

  // Playlist generation (ML-based)
  predict: (features, selection = 'closest') =>
    request('/predict', {
      method: 'POST',
      body: JSON.stringify({ ...features, selection }),
    }),

  getTracks: (trackIds, signal) =>
    request('/tracks', { method: 'POST', body: JSON.stringify({ track_ids: trackIds }), signal }),

  searchTracks: (query) =>
    request('/search-tracks', { method: 'POST', body: JSON.stringify({ query }) }),

  createPlaylist: (trackIds, name = 'Sound Sculptor Playlist') =>
    request('/create-playlist', {
      method: 'POST',
      body: JSON.stringify({ track_ids: trackIds, name }),
    }),

  // AI generation
  retryAiSearch: (songs) =>
    request('/ai/retry', { method: 'POST', body: JSON.stringify({ songs }) }),

  getAiAlternatives: (title, artist) =>
    request('/ai/alternatives', { method: 'POST', body: JSON.stringify({ title, artist }) }),

  generateAiPlaylist: (prompt, signal) =>
    request('/ai/generate', {
      method: 'POST',
      body: JSON.stringify({ prompt }),
      signal,
    }),
}

export default api
