import test from 'node:test'
import assert from 'node:assert/strict'
import { applyRetry, applyRetryBatch, retryBatch, addAlternative } from './aiRecovery.js'

const existing = { id: 'a', name: 'Existing', artist: 'A' }
const recovered = { id: 'b', name: 'Recovered', artist: 'B' }
const alternative = { id: 'c', name: 'Alternative', artist: 'C' }
const draft = { playlist_name: 'Edited', tracks: [existing], excludedIds: ['removed'], songs: [
  { title: 'Existing', artist: 'A', status: 'matched', track: existing },
  { title: 'Recovered', artist: 'B', status: 'search_failed', track: null },
  { title: 'Missing', artist: 'C', status: 'not_found', track: null },
] }

test('retry adds only the recovered song while preserving edits and other statuses', () => {
  const result = applyRetry(draft, 1, { ...draft.songs[1], status: 'matched', track: recovered })
  assert.equal(result.playlist_name, 'Edited')
  assert.deepEqual(result.tracks, [existing, recovered])
  assert.equal(result.songs[2].status, 'not_found')
})

test('retry never restores a track the user removed', () => {
  const result = applyRetry(draft, 1, { ...draft.songs[1], status: 'matched', track: { ...recovered, id: 'removed' } })
  assert.deepEqual(result.tracks, [existing])
})

test('batch retries only search failures and applies ordered outcomes without restoring removed tracks', () => {
  const failed = { ...draft, songs: [...draft.songs, { title: 'Removed', artist: 'D', status: 'search_failed' }] }
  const batch = retryBatch(failed.songs)
  assert.deepEqual(batch, [
    { index: 1, title: 'Recovered', artist: 'B' },
    { index: 3, title: 'Removed', artist: 'D' },
  ])
  const result = applyRetryBatch(failed, batch, [
    { ...failed.songs[1], status: 'matched', track: recovered },
    { ...failed.songs[3], status: 'matched', track: { id: 'removed', name: 'Removed', artist: 'D' } },
  ])
  assert.equal(result.playlist_name, 'Edited')
  assert.deepEqual(result.tracks, [existing, recovered])
  assert.deepEqual(result.songs.map((song) => song.status), ['matched', 'matched', 'not_found', 'matched'])
  assert.equal(result.songs[0], draft.songs[0])
  assert.equal(result.songs[2], draft.songs[2])
  assert.equal(retryBatch(Array(40).fill(failed.songs[1])).length, 30)
})

test('overlong metadata does not block valid retries or truncate titles', () => {
  const boundary = `${'🎵'.repeat(199)}A`
  const songs = [
    { title: 'x'.repeat(201), artist: 'A', status: 'search_failed' },
    { title: 'Valid', artist: 'y'.repeat(201), status: 'search_failed' },
    { title: boundary, artist: 'A', status: 'search_failed' },
    { title: 'Recovered', artist: 'B', status: 'search_failed' },
  ]
  assert.deepEqual(retryBatch(songs), [
    { index: 2, title: boundary, artist: 'A' },
    { index: 3, title: 'Recovered', artist: 'B' },
  ])
})

test('an alternative is added only after explicit selection and retains the original missing status', () => {
  const result = addAlternative(draft, 2, alternative)
  assert.deepEqual(result.tracks, [existing, alternative])
  assert.equal(result.songs[2].status, 'not_found')
  assert.equal(result.songs[2].alternative.id, 'c')
})
