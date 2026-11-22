import test from 'node:test'
import assert from 'node:assert/strict'
import { demoTracks, makeDemoDraft, swapDemoTrack } from './demoCatalog.js'

test('different energy targets produce different fictional drafts', () => {
  const calm = makeDemoDraft(15)
  const lively = makeDemoDraft(90)
  assert.notDeepEqual(calm.map((track) => track.id), lively.map((track) => track.id))
  assert.ok(calm.every((track) => demoTracks.includes(track)))
})

test('swapping replaces only the selected track with an unused catalog entry', () => {
  const draft = makeDemoDraft(40)
  const swapped = swapDemoTrack(draft, draft[1].id, 40)
  assert.notEqual(swapped[1].id, draft[1].id)
  assert.deepEqual([swapped[0], ...swapped.slice(2)], [draft[0], ...draft.slice(2)])
  assert.equal(new Set(swapped.map((track) => track.id)).size, swapped.length)
})
