import test from 'node:test'
import assert from 'node:assert/strict'
import { createMoodSettings, generateManualDraft } from './manualGeneration.js'

const ranges = {
  danceability: [0, 1], energy: [0, 1], loudness: [-58.925, 7.234],
  acousticness: [0, 0.996], instrumentalness: [0, 1], tempo: [30.018, 248.934], liveness: [0, 1],
}

function fakeClient(results) {
  const calls = []
  const lookups = []
  return {
    calls,
    lookups,
    async predict(features, selection) {
      calls.push({ features, selection })
      return results[calls.length - 1]
    },
    async getTracks(ids) {
      lookups.push(ids)
      return {
        tracks: ids.filter((id) => id !== 'missing').map((id) => ({ id, name: `Song ${id}`, artist: 'Artist' })),
        unavailable_ids: ids.filter((id) => id === 'missing'),
      }
    },
  }
}

test('mood settings blend presets and use neutral defaults without a mood', () => {
  const calm = createMoodSettings(['Calm'], false)
  const blend = createMoodSettings(['Calm', 'Happy'], false)
  const neutral = createMoodSettings([], false)

  assert.equal(calm.sliders.energy, 25)
  assert.equal(calm.sliders.acousticness, 75)
  assert.equal(blend.sliders.energy, 47)
  assert.equal(blend.sliders.danceability, 54)
  assert.deepEqual(Object.values(neutral.sliders), Array(7).fill(50))
  assert.equal(calm.selection, 'closest')
})

test('manual generation snapshots preview settings and looks up only the selected tracks', async () => {
  const settings = createMoodSettings(['Calm'], false)
  const client = fakeClient([{ recommended_song_ids: ['a', 'missing'], candidate_song_ids: ['a', 'b', 'missing'] }])
  const draft = await generateManualDraft(settings, client, ranges)

  assert.equal(client.calls[0].features.energy, 0.25)
  assert.equal(client.calls[0].selection, 'closest')
  assert.deepEqual(client.lookups, [['a', 'missing']])
  assert.deepEqual(draft.tracks.map((track) => track.id), ['a'])
  assert.deepEqual(draft.candidates.map((track) => track.id), ['b'])
  assert.deepEqual(draft.unavailableIds, ['missing'])
  assert.deepEqual(draft.generationSettings, settings)
  settings.sliders.energy = 90
  assert.equal(draft.generationSettings.sliders.energy, 25)
})

test('selected tracks are looked up in requests of at most 50 IDs', async () => {
  const ids = Array.from({ length: 60 }, (_, index) => `t${index}`)
  const client = fakeClient([{ recommended_song_ids: ids, candidate_song_ids: [...ids, 'spare'] }])
  const draft = await generateManualDraft(createMoodSettings(['Calm'], false), client, ranges)

  assert.deepEqual(client.lookups.map((batch) => batch.length), [50, 10])
  assert.deepEqual(client.lookups.flat(), ids)
  assert.equal(draft.tracks.length, 60)
  assert.deepEqual(draft.candidates.map((track) => track.id), ['spare'])
})

test('journey generation preserves ordered stages, per-stage settings, and first occurrence of duplicate tracks', async () => {
  const settings = createMoodSettings(['Reflective', 'Calm'], true)
  const client = fakeClient([
    { recommended_song_ids: ['one', 'same'], candidate_song_ids: ['one', 'same', 'extra'] },
    { recommended_song_ids: ['same', 'two'], candidate_song_ids: ['same', 'two', 'other'] },
  ])
  const draft = await generateManualDraft(settings, client, ranges)

  assert.deepEqual(client.calls.map((call) => call.features.energy), [0.35, 0.25])
  assert.deepEqual(draft.tracks.map(({ id, stage }) => [id, stage]), [['one', 'Reflective'], ['same', 'Reflective'], ['two', 'Calm']])
  assert.deepEqual(draft.journeyStages.map((stage) => stage.mood), ['Reflective', 'Calm'])
  assert.deepEqual(draft.candidates.map(({ id, stage }) => [id, stage]), [['extra', 'Reflective'], ['other', 'Calm']])
})

test('generation errors do not return a replacement draft', async () => {
  const settings = createMoodSettings(['Calm'], false)
  await assert.rejects(generateManualDraft(settings, fakeClient([{ recommended_song_ids: [] }]), ranges))
  await assert.rejects(generateManualDraft(settings, { predict: async () => { throw new Error('offline') } }, ranges), /offline/)
  await assert.rejects(generateManualDraft(settings, {
    predict: async () => ({ recommended_song_ids: ['a'] }),
    getTracks: async () => { throw new Error('metadata unavailable') },
  }, ranges), /metadata unavailable/)
})

test('generation keeps its original settings when the caller edits them while a request is pending', async () => {
  const settings = createMoodSettings(['Calm'], false)
  let finishPrediction
  const prediction = new Promise((resolve) => { finishPrediction = resolve })
  const client = {
    predict: () => prediction,
    getTracks: async () => ({ tracks: [{ id: 'a', name: 'Song a', artist: 'Artist' }], unavailable_ids: [] }),
  }
  const pending = generateManualDraft(settings, client, ranges)
  settings.sliders.energy = 90
  finishPrediction({ recommended_song_ids: ['a'] })
  const draft = await pending

  assert.equal(draft.generationSettings.sliders.energy, 25)
  assert.equal(draft.targetFeatures.energy, 0.25)
})
