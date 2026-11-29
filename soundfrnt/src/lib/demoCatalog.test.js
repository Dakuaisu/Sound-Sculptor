import test from 'node:test'
import assert from 'node:assert/strict'
import { demoTracks, makeDemoDraft, swapDemoTrack } from './demoCatalog.js'

test('different energy targets produce different fictional drafts', () => {
  const { tracks: calm } = makeDemoDraft(15)
  const { tracks: lively } = makeDemoDraft(90)
  assert.notDeepEqual(calm.map((track) => track.id), lively.map((track) => track.id))
  assert.ok(calm.every((track) => demoTracks.includes(track)))
})

test('swapping the same slot visits every unused track before repeating, without duplicating tracks', () => {
  const initial = makeDemoDraft(50)
  const seen = new Set([initial.tracks[1].id])
  let draft = initial
  const eligibleCount = demoTracks.length - initial.tracks.length
  for (let i = 0; i < eligibleCount; i += 1) {
    draft = swapDemoTrack(draft, 1, 50)
    assert.ok(!seen.has(draft.tracks[1].id))
    seen.add(draft.tracks[1].id)
    assert.deepEqual([draft.tracks[0], ...draft.tracks.slice(2)], [initial.tracks[0], ...initial.tracks.slice(2)])
    assert.equal(new Set(draft.tracks.map((track) => track.id)).size, draft.tracks.length)
  }
  const nextCycle = swapDemoTrack(draft, 1, 50)
  assert.notEqual(nextCycle.tracks[1].id, draft.tracks[1].id)
  assert.equal(new Set(nextCycle.tracks.map((track) => track.id)).size, draft.tracks.length)
})
