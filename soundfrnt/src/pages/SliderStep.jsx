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
  const { sliders, setSlider, selectedMoods, setDraft, setError } = useStore()
  const [submitting, setSubmitting] = useState(false)
  const [selection, setSelection] = useState('closest')

  const radarValues = SLIDER_CONFIG.map((c) => ({ label: c.label, value: sliders[c.key] }))

  function matchMyMood() {
    if (!selectedMoods.length) return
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
      const features = Object.fromEntries(
        Object.entries(FEATURE_RANGES).map(([key, range]) => [key, sliderTarget(sliders[key], range)])
      )

      const result = await api.predict(features, selection)
      const songIds = result.recommended_song_ids || []
      if (songIds.length === 0) {
        setError('No songs matched your settings. Try widening a few sliders.')
        setSubmitting(false)
        return
      }

      const moodPart = selectedMoods.slice(0, 2).join(' & ')
      const name = moodPart ? `${moodPart} Sculpt` : 'Sound Sculptor Mix'
      const { tracks: pool, unavailable_ids: unavailable } = await api.getTracks(result.candidate_song_ids || songIds)
      const tracks = songIds.map((id) => pool.find((track) => track.id === id)).filter(Boolean)
      const candidates = pool.filter((track) => !songIds.includes(track.id))
      const unavailableIds = unavailable.filter((id) => songIds.includes(id))
      setDraft({ playlist_name: name, source: 'manual', tracks, candidates, unavailableIds, targetFeatures: features, selection })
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
          <fieldset className="space-y-2"><legend className="text-body-sm font-medium text-text-1">Selection</legend><label className="flex items-center gap-2 text-body-sm text-text-2"><input type="radio" name="selection" value="closest" checked={selection === 'closest'} onChange={() => setSelection('closest')} /> Closest matches</label><label className="flex items-center gap-2 text-body-sm text-text-2"><input type="radio" name="selection" value="variety" checked={selection === 'variety'} onChange={() => setSelection('variety')} /> More variety</label><p className="text-caption text-text-3">Variety spreads choices across a larger nearby pool, so some tracks may be less close to your targets.</p></fieldset>
          {SLIDER_CONFIG.map((c) => (
            <FeatureSlider
              key={c.key}
              label={c.label}
              leftLabel={c.left}
              rightLabel={c.right}
              icon={c.icon}
              value={sliders[c.key]}
              valueText={formatTarget(c.key, sliderTarget(sliders[c.key], FEATURE_RANGES[c.key]))}
              onChange={(v) => setSlider(c.key, v)}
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
                <Wand2 className="h-4 w-4" /> Match my mood
              </Button>
            )}
          </Card>
        </div>
      </div>
    </WizardShell>
  )
}
