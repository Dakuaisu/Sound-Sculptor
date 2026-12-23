import test from 'node:test'
import assert from 'node:assert/strict'
import { MOOD_PRESET } from './manualGeneration.js'
import { SCENES, SCENE_INK, blendScenes, rgb, sceneForMoods, sceneForPlaylist, sceneForSliders } from './scenes.js'

const luminance = (color) => rgb(color).map((c) => c / 255)
  .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0)
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

test('every mood has a scene and headline ink that reads on its upper sky', () => {
  assert.deepEqual(Object.keys(SCENES), Object.keys(MOOD_PRESET))
  for (const [mood, scene] of Object.entries(SCENES)) {
    const ink = SCENE_INK[mood] === 'dark' ? '#172C2B' : '#FFFFFF'
    assert.ok(contrast(ink, scene.sky[0]) >= 4.5, mood)
  }
})

test('blending keeps valid colours and numbers between the sources', () => {
  const blend = blendScenes(['Calm', 'Excited'])
  assert.ok(blend.sky.every((color) => /^#[0-9a-f]{6}$/.test(color)))
  assert.equal(blend.stars, 0.5)
  assert.equal(sceneForMoods(['Sad']), SCENES.Sad)
})

test('sliders set at a mood preset land near that mood, and energy roughens the water', () => {
  for (const mood of Object.keys(SCENES)) assert.deepEqual(sceneForSliders(MOOD_PRESET[mood], [mood]).sky, SCENES[mood].sky.map((c) => c.toLowerCase()), mood)
  const calm = sceneForSliders({ ...MOOD_PRESET.Calm, energy: 0 })
  const lively = sceneForSliders({ ...MOOD_PRESET.Calm, energy: 100 })
  assert.ok(lively.wave > calm.wave)
})

test('extreme sliders still produce a paintable scene', () => {
  for (const value of [0, 100]) {
    const scene = sceneForSliders(Object.fromEntries(Object.keys(MOOD_PRESET.Calm).map((key) => [key, value])))
    assert.ok(Object.values(scene).flat().every((v) => typeof v === 'string' ? /^#[0-9a-f]{6}$/i.test(v) : Number.isFinite(v)))
  }
})

test('renaming an AI playlist does not change its cover', () => {
  const songs = [{ title: 'First' }]
  assert.equal(sceneForPlaylist({ songs, playlist_name: 'A' }), sceneForPlaylist({ songs, playlist_name: 'B' }))
})
