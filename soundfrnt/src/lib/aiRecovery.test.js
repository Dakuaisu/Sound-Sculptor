import test from 'node:test'
import assert from 'node:assert/strict'
import { applyRetry, addAlternative } from './aiRecovery.js'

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

test('an alternative is added only after explicit selection and retains the original missing status', () => {
  const result = addAlternative(draft, 2, alternative)
  assert.deepEqual(result.tracks, [existing, alternative])
  assert.equal(result.songs[2].status, 'not_found')
  assert.equal(result.songs[2].alternative.id, 'c')
})
