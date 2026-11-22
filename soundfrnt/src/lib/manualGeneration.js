import { sliderTarget } from './featureValues.js'
import { combineStageResults } from './journey.js'

export const MOOD_PRESET = {
  Happy: { danceability: 72, energy: 68, loudness: 62, acousticness: 35, instrumentalness: 15, tempo: 62, liveness: 30 },
  Sad: { danceability: 30, energy: 25, loudness: 35, acousticness: 70, instrumentalness: 35, tempo: 35, liveness: 25 },
  Excited: { danceability: 80, energy: 85, loudness: 75, acousticness: 20, instrumentalness: 10, tempo: 75, liveness: 40 },
  Calm: { danceability: 35, energy: 25, loudness: 30, acousticness: 75, instrumentalness: 45, tempo: 35, liveness: 25 },
  Energetic: { danceability: 78, energy: 88, loudness: 78, acousticness: 18, instrumentalness: 12, tempo: 78, liveness: 42 },
  Reflective: { danceability: 38, energy: 35, loudness: 38, acousticness: 65, instrumentalness: 50, tempo: 45, liveness: 28 },
}

export function createMoodSettings(selectedMoods, journeyMode) {
  const keys = Object.keys(MOOD_PRESET.Happy)
  const sliders = Object.fromEntries(keys.map((key) => [
    key,
    selectedMoods.length
      ? Math.round(selectedMoods.reduce((sum, mood) => sum + (MOOD_PRESET[mood]?.[key] ?? 50), 0) / selectedMoods.length)
      : 50,
  ]))
  return {
    selectedMoods: [...selectedMoods],
    journeyMode: journeyMode && selectedMoods.length >= 2,
    sliders,
    journeySliders: Object.fromEntries(selectedMoods.map((mood) => [mood, { ...MOOD_PRESET[mood] }])),
    selection: 'closest',
  }
}

export async function generateManualDraft(settings, client, ranges) {
  const snapshot = structuredClone(settings)
  const isJourney = snapshot.journeyMode && snapshot.selectedMoods.length >= 2
  const inputs = isJourney
    ? snapshot.selectedMoods.map((mood) => ({ mood, sliders: snapshot.journeySliders[mood] }))
    : [{ mood: null, sliders: snapshot.sliders }]
  const stages = []

  for (const stage of inputs) {
    const features = Object.fromEntries(Object.entries(ranges).map(([key, range]) => [key, sliderTarget(stage.sliders[key], range)]))
    const result = await client.predict(features, snapshot.selection)
    stages.push({ mood: stage.mood, features, recommended_song_ids: result.recommended_song_ids || [], candidate_song_ids: result.candidate_song_ids || result.recommended_song_ids || [] })
  }

  const combined = combineStageResults(stages)
  if (!combined.selected.length) throw new Error('No songs matched your settings. Try widening a few sliders.')

  const ids = [...new Set([...combined.selected, ...combined.candidates].map((entry) => entry.id))]
  const { tracks: pool, unavailable_ids: unavailable } = await client.getTracks(ids)
  const resolve = (entries) => entries.map((entry) => {
    const track = pool.find((item) => item.id === entry.id)
    return track && (entry.stage ? { ...track, stage: entry.stage } : track)
  }).filter(Boolean)
  const moodPart = snapshot.selectedMoods.slice(0, 2).join(isJourney ? ' to ' : ' & ')

  return {
    playlist_name: moodPart ? `${moodPart} ${isJourney ? 'Journey' : 'Sculpt'}` : 'Sound Sculptor Mix',
    source: 'manual',
    tracks: resolve(combined.selected),
    candidates: resolve(combined.candidates),
    unavailableIds: unavailable.filter((id) => combined.selected.some((entry) => entry.id === id)),
    targetFeatures: isJourney ? null : stages[0].features,
    journeyStages: isJourney ? stages.map(({ mood, features }) => ({ mood, features })) : null,
    selection: snapshot.selection,
    generationSettings: snapshot,
  }
}
