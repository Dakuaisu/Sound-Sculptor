import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import WizardShell from '@/components/layout/WizardShell'
import Button from '@/components/ui/Button'
import FeatureSlider from '@/components/ui/FeatureSlider'
import Landscape from '@/components/Landscape'
import Segmented from '@/components/ui/Segmented'
import { GenerationLoader } from '@/components/ui/Loader'
import useStore from '@/stores/useStore'
import useManualGeneration from '@/hooks/useManualGeneration'
import FEATURE_RANGES from '@/lib/featureRanges.json'
import { formatTarget, sliderTarget } from '@/lib/featureValues'
import { createMoodSettings, MOOD_PRESET } from '@/lib/manualGeneration'
import { sceneForSliders } from '@/lib/scenes'

const SLIDER_CONFIG = [
  { key: 'energy', label: 'Energy', left: 'Calm', right: 'Energetic' },
  { key: 'tempo', label: 'Tempo', left: 'Slow', right: 'Fast' },
  { key: 'danceability', label: 'Danceability', left: 'Still', right: 'Danceable' },
  { key: 'acousticness', label: 'Acousticness', left: 'Electronic', right: 'Acoustic' },
  { key: 'instrumentalness', label: 'Instrumentalness', left: 'Vocal', right: 'Instrumental' },
  { key: 'loudness', label: 'Loudness', left: 'Quiet', right: 'Loud' },
  { key: 'liveness', label: 'Liveness', left: 'Studio', right: 'Live' },
]

const SELECTION = [{ value: 'closest', label: 'Closest matches' }, { value: 'variety', label: 'More variety' }]

export default function SliderStep() {
  const navigate = useNavigate()
  const { draft, selectedMoods, journeyMode } = useStore()
  const isFineTuning = draft?.source === 'manual'
  const [settings, setSettings] = useState(() => {
    if (isFineTuning && draft.generationSettings) return structuredClone(draft.generationSettings)
    return createMoodSettings(selectedMoods, journeyMode)
  })
  const { generate, submitting } = useManualGeneration()
  const [activeMood, setActiveMood] = useState(settings.selectedMoods[0])
  const isJourney = settings.journeyMode
  const activeSliders = isJourney ? settings.journeySliders[activeMood] : settings.sliders

  const scene = useMemo(
    () => sceneForSliders(activeSliders, isJourney ? [activeMood] : settings.selectedMoods),
    [activeSliders, isJourney, activeMood, settings.selectedMoods]
  )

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
    return <GenerationLoader title="Updating your preview…" message="Finding songs that fit your new settings." scene={scene} />
  }

  return (
    <WizardShell
      wide
      step={2}
      title="Fine-tune your sound."
      subtitle="Each slider is a target. The closest songs may not hit every one exactly."
      footer={
        <>
          <Button variant="ghost" onClick={() => navigate(isFineTuning ? '/draft' : '/create/mood')}>{isFineTuning ? 'Cancel' : 'Back'}</Button>
          <Button onClick={() => generate(settings, isFineTuning)}>{isFineTuning ? 'Update preview' : 'Preview playlist'}</Button>
        </>
      }
    >
      <div className="grid gap-8 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
        <div className="sticky top-header z-10 -mx-5 self-start sm:mx-0 sm:pt-4 lg:order-2">
          <div className="h-36 overflow-hidden shadow-e2 sm:h-52 sm:rounded-xl lg:h-[min(560px,64vh)]"><Landscape scene={scene} fade={false} /></div>
        </div>
        <div className="space-y-7">
          {isFineTuning && <p className="rounded-md bg-warn-bg p-4 text-body-sm text-text-1">Updating the preview replaces your current track edits; your playlist name will be kept.</p>}
          {isJourney && (
            <Segmented
              legend="Tune each journey stage"
              options={settings.selectedMoods.map((mood, index) => ({ value: mood, label: `${index + 1}. ${mood}` }))}
              value={activeMood}
              onChange={setActiveMood}
              listClassName="grid-flow-row grid-cols-2 sm:grid-cols-3"
            />
          )}
          {SLIDER_CONFIG.map((c) => (
            <FeatureSlider
              key={c.key}
              label={c.label}
              leftLabel={c.left}
              rightLabel={c.right}
              value={activeSliders[c.key]}
              valueText={formatTarget(c.key, sliderTarget(activeSliders[c.key], FEATURE_RANGES[c.key]))}
              onChange={(v) => changeSlider(c.key, v)}
            />
          ))}
          {settings.selectedMoods.length > 0 && (
            <Button variant="secondary" size="sm" onClick={matchMyMood}>{isJourney ? 'Reset stage to mood' : 'Match my mood'}</Button>
          )}
          <div>
            <Segmented legend="Selection" options={SELECTION} value={settings.selection} onChange={(selection) => setSettings((current) => ({ ...current, selection }))} />
            <p className="mt-2 text-body-sm text-text-3">More variety picks from a wider pool, so some songs may sit further from your targets.</p>
          </div>
          <p className="text-body-sm text-text-3">The catalog covers releases through December 18, 2020.</p>
        </div>
      </div>
    </WizardShell>
  )
}
