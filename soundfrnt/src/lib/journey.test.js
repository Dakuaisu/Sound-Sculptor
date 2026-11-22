import test from 'node:test'
import assert from 'node:assert/strict'
import { combineStageResults, moveStage, updateStage } from './journey.js'

test('stage results retain stage order and deduplicate tracks by first occurrence', () => {
  const stages = [
    { mood: 'Calm', recommended_song_ids: ['a', 'b'], candidate_song_ids: ['a', 'b', 'x'] },
    { mood: 'Happy', recommended_song_ids: ['b', 'c'], candidate_song_ids: ['b', 'c', 'y'] },
  ]
  const result = combineStageResults(stages)
  assert.deepEqual(result.selected, [{ id: 'a', stage: 'Calm' }, { id: 'b', stage: 'Calm' }, { id: 'c', stage: 'Happy' }])
  assert.deepEqual(result.candidates, [{ id: 'x', stage: 'Calm' }, { id: 'y', stage: 'Happy' }])
})

test('reordering a stage changes its position without changing other stages', () => {
  assert.deepEqual(moveStage(['Calm', 'Happy', 'Sad'], 2, -1), ['Calm', 'Sad', 'Happy'])
  assert.deepEqual(moveStage(['Calm', 'Happy'], 0, -1), ['Calm', 'Happy'])
})

test('updating one stage preserves settings in the other stages', () => {
  const stages = { Calm: { energy: 25 }, Happy: { energy: 68 } }
  assert.deepEqual(updateStage(stages, 'Calm', { energy: 10 }), { Calm: { energy: 10 }, Happy: { energy: 68 } })
})
