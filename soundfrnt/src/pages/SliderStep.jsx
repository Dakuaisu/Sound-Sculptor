import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Wand2, Activity, Zap, Volume2, Guitar, Mic2, Gauge, Radio } from 'lucide-react'
import WizardShell from '@/components/layout/WizardShell'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import FeatureSlider from '@/components/ui/FeatureSlider'
import RadarChart from '@/components/ui/RadarChart'
import Equalizer from '@/components/ui/Equalizer'
import { GenerationLoader } from '@/components/ui/Loader'
import useStore from '@/stores/useStore'
import api from '@/services/api'
import FEATURE_RANGES from '@/lib/featureRanges.json'
import { formatTarget, sliderTarget } from '@/lib/featureValues'
import { combineStageResults } from '@/lib/journey'

const SLIDER_CONFIG = [
  { key: 'danceability', label: 'Danceability', left: 'Still', right: 'Danceable', icon: <Activity className="h-4 w-4" /> },
  { key: 'energy', label: 'Energy', left: 'Calm', right: 'Energetic', icon: <Zap className="h-4 w-4" /> },
  { key: 'loudness', label: 'Loudness', left: 'Quiet', right: 'Loud', icon: <Volume2 className="h-4 w-4" /> },
  { key: 'acousticness', label: 'Acousticness', left: 'Electronic', right: 'Acoustic', icon: <Guitar className="h-4 w-4" /> },
  { key: 'instrumentalness', label: 'Instrumentalness', left: 'Vocal', right: 'Instrumental', icon: <Mic2 className="h-4 w-4" /> },
  { key: 'tempo', label: 'Tempo', left: 'Slow', right: 'Fast', icon: <Gauge className="h-4 w-4" /> },
  { key: 'liveness', label: 'Liveness', left: 'Studio', right: 'Live', icon: <Radio className="h-4 w-4" /> },
]

const MOOD_PRESET = {
  Happy: { danceability: 72, energy: 68, loudness: 62, acousticness: 35, instrumentalness: 15, tempo: 62, liveness: 30 },
  Sad: { danceability: 30, energy: 25, loudness: 35, acousticness: 70, instrumentalness: 35, tempo: 35, liveness: 25 },
  Excited: { danceability: 80, energy: 85, loudness: 75, acousticness: 20, instrumentalness: 10, tempo: 75, liveness: 40 },
  Calm: { danceability: 35, energy: 25, loudness: 30, acousticness: 75, instrumentalness: 45, tempo: 35, liveness: 25 },
  Energetic: { danceability: 78, energy: 88, loudness: 78, acousticness: 18, instrumentalness: 12, tempo: 78, liveness: 42 },
  Reflective: { danceability: 38, energy: 35, loudness: 38, acousticness: 65, instrumentalness: 50, tempo: 45, liveness: 28 },
}

const STAGES = ['Reading your settings…', 'Searching the index…', 'Selecting tracks…', 'Preparing your draft…']

export default function SliderStep() {
  const navigate = useNavigate()
  const { sliders, setSlider, selectedMoods, journeyMode, journeySliders, setJourneySliders, setDraft, setError } = useStore()
  const [submitting, setSubmitting] = useState(false)
  const [selection, setSelection] = useState('closest')
  const [activeMood, setActiveMood] = useState(selectedMoods[0])
  const isJourney = journeyMode && selectedMoods.length >= 2
  const activeSliders = isJourney ? (journeySliders[activeMood] || MOOD_PRESET[activeMood]) : sliders

  const radarValues = SLIDER_CONFIG.map((c) => ({ label: c.label, value: activeSliders[c.key] }))

  function changeSlider(key, value) {
    if (isJourney) setJourneySliders(activeMood, { ...activeSliders, [key]: value })
    else setSlider(key, value)
  }

  function matchMyMood() {
    if (!selectedMoods.length) return
    if (isJourney) {
      setJourneySliders(activeMood, { ...MOOD_PRESET[activeMood] })
      return
    }
    const keys = Object.keys(MOOD_PRESET.Happy)
    keys.forEach((key) => {
      const avg = Math.round(
        selectedMoods.reduce((sum, m) => sum + (MOOD_PRESET[m]?.[key] ?? 50), 0) / selectedMoods.length
      )
      setSlider(key, avg)
    })
  }

  async function handleSubmit() {
    setSubmitting(true)
    try {
      const stageInputs = isJourney ? selectedMoods.map((mood) => ({ mood, sliders: journeySliders[mood] || MOOD_PRESET[mood] })) : [{ mood: null, sliders }]
      const stages = []
      for (const stage of stageInputs) {
        const features = Object.fromEntries(Object.entries(FEATURE_RANGES).map(([key, range]) => [key, sliderTarget(stage.sliders[key], range)]))
        const result = await api.predict(features, selection)
        stages.push({ mood: stage.mood, features, recommended_song_ids: result.recommended_song_ids || [], candidate_song_ids: result.candidate_song_ids || result.recommended_song_ids || [] })
      }
      const combined = combineStageResults(stages)
      if (combined.selected.length === 0) {
        setError('No songs matched your settings. Try widening a few sliders.')
        setSubmitting(false)
        return
      }

      const moodPart = selectedMoods.slice(0, 2).join(isJourney ? ' to ' : ' & ')
      const name = moodPart ? `${moodPart} ${isJourney ? 'Journey' : 'Sculpt'}` : 'Sound Sculptor Mix'
      const ids = [...new Set([...combined.selected, ...combined.candidates].map((entry) => entry.id))]
      const { tracks: pool, unavailable_ids: unavailable } = await api.getTracks(ids)
      const resolve = (entries) => entries.map((entry) => { const track = pool.find((item) => item.id === entry.id); return track && (entry.stage ? { ...track, stage: entry.stage } : track) }).filter(Boolean)
      const tracks = resolve(combined.selected)
      const candidates = resolve(combined.candidates)
      const unavailableIds = unavailable.filter((id) => combined.selected.some((entry) => entry.id === id))
      setDraft({ playlist_name: name, source: 'manual', tracks, candidates, unavailableIds, targetFeatures: isJourney ? null : stages[0].features, journeyStages: isJourney ? stages.map(({ mood, features }) => ({ mood, features })) : null, selection })
      navigate('/draft')
    } catch (err) {
      setError(err.message)
      setSubmitting(false)
    }
  }

  if (submitting) {
    return <GenerationLoader title="Preparing your draft" stages={STAGES} />
  }

  return (
    <WizardShell
      step={1}
      title="Fine-tune your sound"
      subtitle="Set targets across seven dimensions. The nearest tracks may not match every target exactly."
      footer={
        <>
          <Button variant="ghost" onClick={() => navigate('/create/mood')}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <Button onClick={handleSubmit}>Generate draft</Button>
        </>
      }
    >
      <div className="grid gap-8 lg:grid-cols-[1fr_240px]">
        <div className="space-y-6">
          {isJourney && <fieldset className="space-y-2"><legend className="text-body-sm font-medium text-text-1">Tune each journey stage</legend><p className="text-caption text-text-3">Each stage starts from its mood preset. Select a stage to adjust its own targets.</p><div className="flex flex-wrap gap-3">{selectedMoods.map((mood, index) => <label key={mood} className="flex items-center gap-2 text-body-sm text-text-2"><input type="radio" name="journey-stage" checked={activeMood === mood} onChange={() => setActiveMood(mood)} /> {index + 1}. {mood}</label>)}</div></fieldset>}
          <fieldset className="space-y-2"><legend className="text-body-sm font-medium text-text-1">Selection</legend><label className="flex items-center gap-2 text-body-sm text-text-2"><input type="radio" name="selection" value="closest" checked={selection === 'closest'} onChange={() => setSelection('closest')} /> Closest matches</label><label className="flex items-center gap-2 text-body-sm text-text-2"><input type="radio" name="selection" value="variety" checked={selection === 'variety'} onChange={() => setSelection('variety')} /> More variety</label><p className="text-caption text-text-3">Variety spreads choices across a larger nearby pool, so some tracks may be less close to your targets.</p></fieldset>
          {SLIDER_CONFIG.map((c) => (
            <FeatureSlider
              key={c.key}
              label={c.label}
              leftLabel={c.left}
              rightLabel={c.right}
              icon={c.icon}
              value={activeSliders[c.key]}
              valueText={formatTarget(c.key, sliderTarget(activeSliders[c.key], FEATURE_RANGES[c.key]))}
              onChange={(v) => changeSlider(c.key, v)}
            />
          ))}
          <p className="text-caption text-text-3">The indexed catalog is a snapshot through December 18, 2020; newer releases are not included.</p>
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start">
          <Card className="p-5">
            <div className="mx-auto aspect-square w-full max-w-[200px]">
              <RadarChart values={radarValues} />
            </div>
            <div className="mt-3 flex items-center justify-center gap-2 text-text-3">
              <Equalizer bars={5} className="h-5 w-9 text-primary-400" />
              <span className="text-caption">Your sound signature</span>
            </div>
            {selectedMoods.length > 0 && (
              <Button variant="secondary" size="sm" className="mt-4 w-full" onClick={matchMyMood}>
                <Wand2 className="h-4 w-4" /> {isJourney ? 'Reset stage to mood' : 'Match my mood'}
              </Button>
            )}
          </Card>
        </div>
      </div>
    </WizardShell>
  )
}
