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
import useManualGeneration from '@/hooks/useManualGeneration'
import FEATURE_RANGES from '@/lib/featureRanges.json'
import { formatTarget, sliderTarget } from '@/lib/featureValues'
import { createMoodSettings, MOOD_PRESET } from '@/lib/manualGeneration'

const SLIDER_CONFIG = [
  { key: 'danceability', label: 'Danceability', left: 'Still', right: 'Danceable', icon: <Activity className="h-4 w-4" /> },
  { key: 'energy', label: 'Energy', left: 'Calm', right: 'Energetic', icon: <Zap className="h-4 w-4" /> },
  { key: 'loudness', label: 'Loudness', left: 'Quiet', right: 'Loud', icon: <Volume2 className="h-4 w-4" /> },
  { key: 'acousticness', label: 'Acousticness', left: 'Electronic', right: 'Acoustic', icon: <Guitar className="h-4 w-4" /> },
  { key: 'instrumentalness', label: 'Instrumentalness', left: 'Vocal', right: 'Instrumental', icon: <Mic2 className="h-4 w-4" /> },
  { key: 'tempo', label: 'Tempo', left: 'Slow', right: 'Fast', icon: <Gauge className="h-4 w-4" /> },
  { key: 'liveness', label: 'Liveness', left: 'Studio', right: 'Live', icon: <Radio className="h-4 w-4" /> },
]

const STAGES = ['Reading your settings…', 'Searching the index…', 'Selecting tracks…', 'Preparing your draft…']

export default function SliderStep() {
  const navigate = useNavigate()
  const { draft, sliders, selectedMoods, journeyMode, journeySliders } = useStore()
  const isFineTuning = draft?.source === 'manual'
  const [settings, setSettings] = useState(() => {
    if (isFineTuning && draft.generationSettings) return structuredClone(draft.generationSettings)
    const initial = createMoodSettings(selectedMoods, journeyMode)
    return { ...initial, sliders: { ...sliders }, journeySliders: { ...initial.journeySliders, ...journeySliders } }
  })
  const { generate, submitting } = useManualGeneration()
  const [activeMood, setActiveMood] = useState(settings.selectedMoods[0])
  const isJourney = settings.journeyMode
  const activeSliders = isJourney ? settings.journeySliders[activeMood] : settings.sliders

  const radarValues = SLIDER_CONFIG.map((c) => ({ label: c.label, value: activeSliders[c.key] }))

  function changeSlider(key, value) {
    setSettings((current) => isJourney
      ? { ...current, journeySliders: { ...current.journeySliders, [activeMood]: { ...activeSliders, [key]: value } } }
      : { ...current, sliders: { ...activeSliders, [key]: value } })
  }

  function matchMyMood() {
    if (!settings.selectedMoods.length) return
    if (isJourney) {
      setSettings((current) => ({ ...current, journeySliders: { ...current.journeySliders, [activeMood]: { ...MOOD_PRESET[activeMood] } } }))
      return
    }
    setSettings((current) => ({ ...current, sliders: createMoodSettings(current.selectedMoods, false).sliders }))
  }

  if (submitting) {
    return <GenerationLoader title="Preparing your draft" stages={STAGES} />
  }

  return (
    <WizardShell
      step={2}
      title="Fine-tune your sound"
      subtitle="Set targets across seven dimensions. The nearest tracks may not match every target exactly."
      footer={
        <>
          <Button variant="ghost" onClick={() => navigate(isFineTuning ? '/draft' : '/create/mood')}>
            <ArrowLeft className="h-4 w-4" /> {isFineTuning ? 'Cancel' : 'Back'}
          </Button>
          <Button onClick={() => generate(settings, isFineTuning)}>{isFineTuning ? 'Update preview' : 'Preview playlist'}</Button>
        </>
      }
    >
      <div className="grid gap-8 lg:grid-cols-[1fr_240px]">
        <div className="space-y-6">
          {isFineTuning && <p className="text-body-sm text-text-3">Updating the preview replaces your current track edits; your playlist name will be kept.</p>}
          {isJourney && <fieldset className="space-y-2"><legend className="text-body-sm font-medium text-text-1">Tune each journey stage</legend><p className="text-caption text-text-3">Select a stage to adjust its own targets.</p><div className="flex flex-wrap gap-3">{settings.selectedMoods.map((mood, index) => <label key={mood} className="flex items-center gap-2 text-body-sm text-text-2"><input type="radio" name="journey-stage" checked={activeMood === mood} onChange={() => setActiveMood(mood)} /> {index + 1}. {mood}</label>)}</div></fieldset>}
          <fieldset className="space-y-2"><legend className="text-body-sm font-medium text-text-1">Selection</legend><label className="flex items-center gap-2 text-body-sm text-text-2"><input type="radio" name="selection" value="closest" checked={settings.selection === 'closest'} onChange={() => setSettings((current) => ({ ...current, selection: 'closest' }))} /> Closest matches</label><label className="flex items-center gap-2 text-body-sm text-text-2"><input type="radio" name="selection" value="variety" checked={settings.selection === 'variety'} onChange={() => setSettings((current) => ({ ...current, selection: 'variety' }))} /> More variety</label><p className="text-caption text-text-3">Variety spreads choices across a larger nearby pool, so some tracks may be less close to your targets.</p></fieldset>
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
            {settings.selectedMoods.length > 0 && (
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
