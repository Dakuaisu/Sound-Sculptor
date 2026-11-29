import test from 'node:test'
import assert from 'node:assert/strict'
import * as draftActions from './draft.js'
import { nextCandidate, removeTrack, replaceTrack, swapCandidate } from './draft.js'

const tracks = [
  { id: 'a', name: 'First', artist: 'A' },
  { id: 'b', name: 'Second', artist: 'B' },
  { id: 'c', name: 'Third', artist: 'C' },
]

test('removing one track leaves its neighbours untouched', () => {
  assert.deepEqual(removeTrack(tracks, 'b'), [tracks[0], tracks[2]])
})

test('replacing one track preserves the rest and their order', () => {
  const replacement = { id: 'x', name: 'Replacement', artist: 'X' }
  assert.deepEqual(replaceTrack(tracks, 'b', replacement), [tracks[0], replacement, tracks[2]])
})

test('a duplicate replacement does not alter the draft', () => {
  assert.deepEqual(replaceTrack(tracks, 'b', tracks[0]), tracks)
})

test('candidate swap consumes an unused replacement without changing neighbours', () => {
  const candidates = [tracks[0], { id: 'x', name: 'Fourth', artist: 'X' }, { id: 'y', name: 'Fifth', artist: 'Y' }]
  const result = swapCandidate(tracks, 'b', candidates)
  assert.deepEqual(result.tracks.map((track) => track.id), ['a', 'x', 'c'])
  assert.deepEqual(result.candidates.map((track) => track.id), ['a', 'y'])
})

test('a looked-up candidate replaces the track and keeps its journey stage', () => {
  const staged = [{ ...tracks[0], stage: 'Calm' }, { ...tracks[1], stage: 'Happy' }]
  const candidates = [{ id: 'x', stage: 'Happy' }, { id: 'y', stage: 'Calm' }]
  assert.deepEqual(nextCandidate(staged, 'a', candidates), { id: 'y', stage: 'Calm' })

  const result = swapCandidate(staged, 'a', candidates, { id: 'y', name: 'Looked up', artist: 'Y' })
  assert.deepEqual(result.tracks[0], { id: 'y', name: 'Looked up', artist: 'Y', stage: 'Calm' })
  assert.deepEqual(result.candidates, [{ id: 'x', stage: 'Happy' }])
})

test('journey swaps stay within the selected track stage', () => {
  const staged = [{ ...tracks[0], stage: 'Calm' }, { ...tracks[1], stage: 'Happy' }]
  const candidates = [{ id: 'x', stage: 'Happy' }, { id: 'y', stage: 'Calm' }]
  const result = swapCandidate(staged, 'a', candidates)
  assert.equal(result.tracks[0].id, 'y')
  assert.equal(result.tracks[0].stage, 'Calm')
  assert.equal(result.tracks[1].id, 'b')
})

test('a pending swap is stale after regeneration even when IDs are reused', () => {
  const candidate = { id: 'x' }
  const pending = { version: 4, track: tracks[0], candidate }
  const state = { draftVersion: 5, draft: { tracks, candidates: [candidate] } }
  assert.equal(draftActions.isCurrentSwap(state, pending), false)
})

test('a pending swap is stale when its target or candidate has changed', () => {
  const candidate = { id: 'x' }
  const pending = { version: 4, track: tracks[0], candidate }
  const state = { draftVersion: 4, draft: { tracks, candidates: [candidate] } }
  assert.equal(draftActions.isCurrentSwap(state, pending), true)
  assert.equal(draftActions.isCurrentSwap({ ...state, draft: { ...state.draft, tracks: tracks.slice(1) } }, pending), false)
  assert.equal(draftActions.isCurrentSwap({ ...state, draft: { ...state.draft, tracks: [{ ...tracks[0] }, ...tracks.slice(1)] } }, pending), false)
  assert.equal(draftActions.isCurrentSwap({ ...state, draft: { ...state.draft, candidates: [] } }, pending), false)
  assert.equal(draftActions.isCurrentSwap({ ...state, draft: { ...state.draft, tracks: [...tracks, candidate] } }, pending), false)
})

test('a pending swap remains current after unrelated draft edits', () => {
  const candidate = { id: 'x' }
  const pending = { version: 4, track: tracks[0], candidate }
  const state = { draftVersion: 4, draft: { playlist_name: 'Renamed', tracks: [tracks[0], tracks[2]], candidates: [candidate] } }
  assert.equal(draftActions.isCurrentSwap(state, pending), true)
})
