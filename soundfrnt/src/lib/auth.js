const RECONNECT_QUERY = '?error=session'
const CONNECT_MESSAGES = new Map([
  ['denied', 'Spotify authorization was declined. You can try again when you’re ready.'],
  ['state', 'This Spotify sign-in attempt could not be verified. Please start again.'],
  ['token', 'Spotify sign-in could not be completed. Please try again.'],
  ['session', 'Your Spotify session ended. Reconnect to continue.'],
])

export function shouldReconnect(status, endpoint, isAuthenticated) {
  // A first visit without a session is a normal outcome of the bootstrap probe.
  return status === 401 && (endpoint !== '/me' || isAuthenticated)
}

export function isReconnectPage({ pathname, search }) {
  return pathname === '/connect' && search === RECONNECT_QUERY
}

export function authDestination(state, location) {
  if (state.reconnectRequired && !isReconnectPage(location)) return `/connect${RECONNECT_QUERY}`
  if (state.authReady && state.isAuthenticated && state.resumeDraft && location.pathname !== '/draft') return '/draft'
  return null
}

export function bootstrapError({ status, message }) {
  if (status === 401) return null
  return status ? message : 'Could not reach Sound Sculptor. Check your connection and reload the page.'
}

export function connectMessage(search, authError) {
  return CONNECT_MESSAGES.get(new URLSearchParams(search).get('error')) || authError
}
