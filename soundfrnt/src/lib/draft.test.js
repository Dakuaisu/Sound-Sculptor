import test from 'node:test'
import assert from 'node:assert/strict'
import { removeTrack, replaceTrack } from './draft.js'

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
