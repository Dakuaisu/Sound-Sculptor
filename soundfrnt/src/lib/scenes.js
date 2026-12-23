// Scene recipes for the landscape painter. Every value is a number or a colour so
// any two scenes can be blended; see DESIGN.md "The landscape".
import { createMoodSettings, MOOD_PRESET } from './manualGeneration.js'

// sky: top to horizon. ridges: far to near. ink: text colour that reads on the upper sky.
export const SCENES = {
  Happy: {
    sky: ['#4F9BC4', '#8CC3DA', '#CFE6E4', '#FBF0CF'], ridges: ['#A9CDC4', '#79AF84', '#3F8450'],
    water: '#3E8C93', light: '#FFF3C4', cloud: '#FFFFFF', haze: '#EAF3DF',
    sunX: 0.74, sunY: 0.3, sunSize: 0.045, glow: 0.75, horizon: 0.74, relief: 0.46, jag: 0.12,
    clouds: 0.75, stars: 0, aurora: 0, rain: 0, mist: 0.35, trees: 0.35, reeds: 0.35, flowers: 1, wave: 0.35, glint: 0.7,
  },
  Sad: {
    sky: ['#46586A', '#6A7D8C', '#93A3AB', '#C3CCCB'], ridges: ['#94A4AB', '#647781', '#33454E'],
    water: '#41545F', light: '#E4ECEA', cloud: '#7F8F9A', haze: '#B4C0C2',
    sunX: 0.3, sunY: 0.62, sunSize: 0, glow: 0.35, horizon: 0.66, relief: 0.56, jag: 0.4,
    clouds: 1, stars: 0, aurora: 0, rain: 1, mist: 0.95, trees: 0.7, reeds: 0.2, flowers: 0, wave: 0.45, glint: 0.3,
  },
  Excited: {
    sky: ['#07131F', '#0D2A3A', '#17505A', '#3E8E83'], ridges: ['#2B6268', '#174048', '#081C24'],
    water: '#0A2530', light: '#B9FFE0', cloud: '#1D4650', haze: '#347C78',
    sunX: 0.5, sunY: 0.7, sunSize: 0, glow: 0.4, horizon: 0.68, relief: 0.52, jag: 0.95,
    clouds: 0.1, stars: 1, aurora: 1, rain: 0, mist: 0.4, trees: 0.8, reeds: 0, flowers: 0, wave: 0.3, glint: 0.35,
  },
  Calm: {
    sky: ['#9CC3C6', '#BFDAD6', '#E0EBE0', '#FBEBD6'], ridges: ['#B4CFCC', '#7FA8A5', '#3F6F6B'],
    water: '#5E9593', light: '#FFF4E0', cloud: '#FBFBF4', haze: '#EDF1E6',
    sunX: 0.66, sunY: 0.5, sunSize: 0.032, glow: 0.8, horizon: 0.62, relief: 0.5, jag: 0.45,
    clouds: 0.35, stars: 0, aurora: 0, rain: 0, mist: 0.9, trees: 0.75, reeds: 0.7, flowers: 0, wave: 0.08, glint: 0.4,
  },
  Energetic: {
    sky: ['#2C5474', '#7A87A0', '#EFA184', '#FFD79B'], ridges: ['#B98288', '#76505F', '#2E2B3A'],
    water: '#3C5068', light: '#FFE3A8', cloud: '#FFC3A0', haze: '#F6B893',
    sunX: 0.62, sunY: 0.58, sunSize: 0.055, glow: 1, horizon: 0.6, relief: 0.56, jag: 0.8,
    clouds: 0.8, stars: 0, aurora: 0, rain: 0, mist: 0.3, trees: 0.3, reeds: 0.1, flowers: 0, wave: 1, glint: 1,
  },
  Reflective: {
    sky: ['#1D2440', '#443E66', '#916680', '#E3A48C'], ridges: ['#80617F', '#4A4263', '#1C2036'],
    water: '#2C3152', light: '#FFE9CF', cloud: '#A97B8E', haze: '#B98390',
    sunX: 0.7, sunY: 0.3, sunSize: 0.036, glow: 0.45, horizon: 0.64, relief: 0.5, jag: 0.35,
    clouds: 0.4, stars: 0.55, aurora: 0, rain: 0, mist: 0.65, trees: 0.6, reeds: 0.6, flowers: 0, wave: 0.15, glint: 0.65,
  },
}

export const SCENE_INK = { Happy: 'dark', Sad: 'light', Excited: 'light', Calm: 'dark', Energetic: 'light', Reflective: 'light' }

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const hex = (channels) => `#${channels.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`

function blendValue(values, weights) {
  if (Array.isArray(values[0])) return values[0].map((_, i) => blendValue(values.map((v) => v[i]), weights))
  if (typeof values[0] === 'string') {
    // Average squared channels: a plain average turns blended skies muddy.
    const channels = values.map(rgb)
    return hex([0, 1, 2].map((c) => Math.sqrt(channels.reduce((sum, v, i) => sum + weights[i] * v[c] ** 2, 0))))
  }
  return values.reduce((sum, v, i) => sum + weights[i] * v, 0)
}

export function blendScenes(names, weights = names.map(() => 1 / names.length)) {
  if (names.length === 1) return SCENES[names[0]]
  const scenes = names.map((name) => SCENES[name])
  return Object.fromEntries(Object.keys(scenes[0]).map((key) => [key, blendValue(scenes.map((s) => s[key]), weights)]))
}

export const sceneForMoods = (moods) => blendScenes(moods.length ? moods : ['Calm'])

/** Move the sun or moon clear of a headline laid over the sky. */
export const besideText = (scene) => ({ ...scene, sunX: 0.87, sunY: scene.sunY < 0.45 ? 0.11 : scene.sunY })

function distance(sliders, preset) {
  return Object.keys(preset).reduce((sum, key) => sum + ((sliders[key] - preset[key]) / 100) ** 2, 0)
}

// Excited is left out: its night sky averages to mud with Energetic's sunset, and their sliders nearly match.
const PLACES = Object.keys(SCENES).filter((name) => name !== 'Excited')

function nearestPlace(sliders) {
  const closeness = PLACES.map((name) => Math.exp(-distance(sliders, MOOD_PRESET[name]) * 40))
  const total = closeness.reduce((a, b) => a + b, 0)
  if (total < 1e-9) return SCENES[PLACES.reduce((a, b) => distance(sliders, MOOD_PRESET[a]) <= distance(sliders, MOOD_PRESET[b]) ? a : b)]
  return blendScenes(PLACES, closeness.map((c) => c / total))
}

/**
 * The scene for a set of 0-100 sliders. It starts at the chosen moods and travels toward the
 * nearest place as the sliders leave them; single sliders set the details.
 */
export function sceneForSliders(sliders, moods = []) {
  let scene = nearestPlace(sliders)
  if (moods.length) {
    const travel = Math.min(1, distance(sliders, createMoodSettings(moods, false).sliders) * 2.5)
    const [from, to] = [sceneForMoods(moods), scene]
    scene = Object.fromEntries(Object.keys(from).map((key) => [key, blendValue([from[key], to[key]], [1 - travel, travel])]))
  }
  const unit = (key) => sliders[key] / 100
  return {
    ...scene,
    wave: 0.05 + unit('energy') * 0.6 + unit('tempo') * 0.4,
    glint: 0.2 + unit('energy') * 0.8,
    trees: unit('acousticness'),
    reeds: unit('acousticness') * 0.8,
    mist: 0.15 + unit('instrumentalness') * 0.85,
    relief: 0.22 + unit('loudness') * 0.45,
    flowers: Math.max(0, unit('danceability') - 0.5) * 2 * (0.12 + 0.88 * scene.flowers),
  }
}

const nameHash = (text) => [...text].reduce((sum, char) => (sum * 31 + char.codePointAt(0)) >>> 0, 7)

/** Cover art for a draft or saved playlist. AI playlists have no sliders, so their prompt result picks the place. */
export function sceneForPlaylist({ generationSettings: settings, songs, playlist_name: name = '' }) {
  if (!settings) {
    const names = Object.keys(SCENES)
    return SCENES[names[nameHash(songs?.[0]?.title || name) % names.length]]
  }
  return settings.journeyMode ? sceneForMoods(settings.selectedMoods) : sceneForSliders(settings.sliders, settings.selectedMoods)
}
