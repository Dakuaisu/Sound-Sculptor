import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { authDestination, bootstrapError, connectMessage } from '../lib/auth.js'

function mockStorage(name) {
  const values = new Map()
  Object.defineProperty(globalThis, name, { configurable: true, value: {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  } })
}

mockStorage('localStorage')
mockStorage('sessionStorage')
const { default: store } = await import('./useStore.js')
const { default: api } = await import('../services/api.js')

const location = (pathname, search = '') => ({ pathname, search })
const draft = { playlist_name: ' Edited mix ', source: 'ai', tracks: [{ id: 'a', name: 'Example', artist: 'Synthetic' }] }

beforeEach(() => {
  store.getState().startOver()
  store.getState().logout()
  store.getState().acknowledgeReconnect()
})

test('an expired action redirects to Connect and the draft resumes after OAuth reload in this tab', async (t) => {
  store.getState().setUser({ id: 'synthetic' })
  store.getState().startDraft(draft)
  t.mock.method(globalThis, 'fetch', async () => new Response('{"error":"Session ended."}', { status: 401 }))
  await assert.rejects(api.searchTracks('Example'), { message: 'Session ended.', status: 401 })

  assert.equal(store.getState().user, null)
  assert.equal(store.getState().isAuthenticated, false)
  assert.equal(authDestination(store.getState(), location('/draft')), '/connect?error=session')
  assert.match(connectMessage('?error=session', null), /Spotify session ended/)
  assert.equal(authDestination(store.getState(), location('/connect', '?error=session')), null)

  const { default: reloaded } = await import('./useStore.js?oauth-return')
  assert.deepEqual(reloaded.getState().draft, draft)
  assert.equal(authDestination(reloaded.getState(), location('/choice')), null)
  reloaded.getState().setUser({ id: 'synthetic' })
  reloaded.getState().setAuthReady(true)
  assert.equal(authDestination(reloaded.getState(), location('/choice')), '/draft')
  reloaded.getState().acknowledgeDraftResume()
  assert.equal(authDestination(reloaded.getState(), location('/choice')), null)
})

test('anonymous bootstrap is quiet and a 403 retains its reason without ending a session', async (t) => {
  const refused = 'This Spotify account must be added in the Developer Dashboard.'
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 401 }))
  await assert.rejects(api.getUser(), { status: 401 })
  assert.equal(authDestination(store.getState(), location('/')), null)
  assert.equal(connectMessage('', null), null)

  fetch.mock.mockImplementation(async () => new Response(JSON.stringify({ error: refused }), { status: 403 }))
  await assert.rejects(api.getUser(), (error) => {
    assert.equal(error.status, 403)
    assert.equal(connectMessage('', error.message), refused)
    return true
  })
  assert.equal(store.getState().reconnectRequired, false)
  const reasons = ['denied', 'state', 'token'].map((code) => connectMessage(`?error=${code}`, null))
  assert.ok(reasons.every(Boolean))
  assert.equal(new Set(reasons).size, 3)
  assert.equal(connectMessage('?error=unknown', null), null)
})

test('a stale save cannot clear a newer draft; a successful save clears the saved draft across reload', async () => {
  store.getState().startDraft({ ...draft, playlist_name: 'Old draft' })
  const old = store.getState()
  store.getState().startDraft(draft)
  assert.equal(store.getState().completeSave(old.draftVersion, old.draft, {}), false)
  assert.equal(store.getState().draft, draft)

  const { draftVersion } = store.getState()
  assert.equal(store.getState().completeSave(draftVersion, draft, { playlist_id: 'saved-test' }), true)
  assert.equal(store.getState().playlist.playlist_name, 'Edited mix')
  assert.equal(store.getState().playlist.playlist_id, 'saved-test')
  assert.equal(store.getState().draft, null)
  const { default: reloaded } = await import('./useStore.js?after-save')
  assert.equal(reloaded.getState().draft, null)

  store.getState().startDraft(draft)
  store.getState().toggleMood('Calm')
  store.getState().startOver()
  assert.equal(store.getState().draft, null)
  assert.equal(store.getState().playlist, null)
  assert.deepEqual(store.getState().selectedMoods, [])
})

test('a save preserves edits made to the same draft while the request was pending', async () => {
  store.getState().startDraft(draft)
  const { draftVersion, draft: savedDraft } = store.getState()
  const edited = { ...savedDraft, playlist_name: 'Later edits', tracks: [] }
  store.getState().setDraft(edited)

  assert.equal(store.getState().completeSave(draftVersion, savedDraft, { playlist_id: 'saved-test' }), false)
  assert.equal(store.getState().draft, edited)
  assert.equal(store.getState().playlist.playlist_id, 'saved-test')
  assert.equal(store.getState().playlist.playlist_name, 'Edited mix')
  const { default: reloaded } = await import('./useStore.js?after-edited-save')
  assert.deepEqual(reloaded.getState().draft, edited)
})

test('an aborted track lookup cannot trigger a late reconnect', async (t) => {
  let respond
  t.mock.method(globalThis, 'fetch', () => new Promise((resolve) => { respond = resolve }))
  const controller = new AbortController()
  const request = api.getTracks(['synthetic'], controller.signal)
  controller.abort()
  respond(new Response('{"error":"Session ended."}', { status: 401 }))

  await assert.rejects(request, { status: 401 })
  assert.equal(store.getState().reconnectRequired, false)
})

test('explicit logout clears tab draft and account results and invalidates an old save', async () => {
  store.getState().setUser({ id: 'first-user' })
  store.getState().startDraft(draft)
  const { draftVersion, draft: savedDraft } = store.getState()
  store.setState({ playlist: { playlist_id: 'old-result' } })
  store.getState().requireReconnect()

  store.getState().logout()
  assert.equal(store.getState().draft, null)
  assert.equal(store.getState().playlist, null)
  assert.equal(store.getState().resumeDraft, false)
  assert.equal(store.getState().reconnectRequired, false)
  assert.equal(sessionStorage.getItem('sound-sculptor-draft'), null)
  assert.equal(store.getState().completeSave(draftVersion, savedDraft, { playlist_id: 'late' }), false)
  const { default: reloaded } = await import('./useStore.js?after-logout')
  assert.equal(reloaded.getState().draft, null)
})

test('an earlier account request cannot reconnect or log out a later account', async (t) => {
  store.getState().setUser({ id: 'first-user' })
  let respond
  t.mock.method(globalThis, 'fetch', () => new Promise((resolve) => { respond = resolve }))
  const request = api.searchTracks('Example')
  store.getState().logout()
  store.getState().setUser({ id: 'second-user' })
  respond(new Response('{"error":"Session ended."}', { status: 401 }))

  await assert.rejects(request, { name: 'AbortError' })
  assert.equal(store.getState().reconnectRequired, false)
  assert.equal(store.getState().user.id, 'second-user')
})

test('a successful response from an earlier account is discarded after logout', async (t) => {
  store.getState().setUser({ id: 'first-user' })
  let respond
  t.mock.method(globalThis, 'fetch', () => new Promise((resolve) => { respond = resolve }))
  const request = api.searchTracks('Example')
  store.getState().logout()
  respond(new Response('{"tracks":[{"id":"old-account"}]}', { status: 200 }))

  await assert.rejects(request, { name: 'AbortError' })
  assert.equal(store.getState().draft, null)
})

test('a draft cannot be saved twice at once, but can be saved again afterwards', () => {
  store.getState().startDraft(draft)
  const { draftVersion } = store.getState()
  assert.equal(store.getState().beginSave(draftVersion), true)
  assert.equal(store.getState().beginSave(draftVersion), false)
  store.getState().endSave(draftVersion)
  assert.equal(store.getState().beginSave(draftVersion), true)
})

test('an older save finishing does not unlock the save of a newer draft', () => {
  store.getState().startDraft(draft)
  const older = store.getState().draftVersion
  store.getState().beginSave(older)
  store.getState().startDraft(draft)
  const newer = store.getState().draftVersion
  assert.equal(store.getState().beginSave(newer), true)
  store.getState().endSave(older)
  assert.equal(store.getState().beginSave(newer), false)
})

test('startup reports outages and refusals but not a missing session', () => {
  assert.equal(bootstrapError({ status: 401, message: 'Connect your account.' }), null)
  assert.equal(bootstrapError({ status: 403, message: 'Not allowlisted.' }), 'Not allowlisted.')
  assert.equal(bootstrapError({ status: 503, message: 'Try again.' }), 'Try again.')
  assert.ok(bootstrapError(new TypeError('Failed to fetch')).includes('reload'))
})
