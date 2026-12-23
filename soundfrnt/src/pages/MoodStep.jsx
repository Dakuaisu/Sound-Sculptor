import { useNavigate } from 'react-router-dom'
import { ArrowUp, ArrowDown } from 'lucide-react'
import WizardShell from '@/components/layout/WizardShell'
import Button from '@/components/ui/Button'
import MoodTile from '@/components/ui/MoodTile'
import Segmented from '@/components/ui/Segmented'
import { GenerationLoader } from '@/components/ui/Loader'
import useManualGeneration from '@/hooks/useManualGeneration'
import { createMoodSettings } from '@/lib/manualGeneration'
import { SCENES, sceneForMoods } from '@/lib/scenes'
import useStore from '@/stores/useStore'

const APPROACHES = [{ value: 'blend', label: 'Blend moods' }, { value: 'journey', label: 'Ordered journey' }]

export default function MoodStep() {
  const navigate = useNavigate()
  const { selectedMoods, toggleMood, journeyMode, setJourneyMode, moveMood } = useStore()
  const { generate, submitting } = useManualGeneration()

  if (submitting) {
    return (
      <GenerationLoader
        title="Building your preview…"
        message={selectedMoods.length ? `Finding songs for ${selectedMoods.join(journeyMode ? ', then ' : ' and ')}.` : 'Finding songs for a balanced mix.'}
        scene={sceneForMoods(selectedMoods)}
      />
    )
  }

  return (
    <WizardShell
      step={0}
      title="How are you feeling?"
      subtitle="Pick the moods that fit, or leave them blank for a balanced mix."
      footer={
        <>
          <Button variant="ghost" onClick={() => navigate('/choice')}>Back</Button>
          <Button disabled={journeyMode && selectedMoods.length < 2} onClick={() => generate(createMoodSettings(selectedMoods, journeyMode))}>Preview playlist</Button>
        </>
      }
    >
      <Segmented
        legend="Mood approach"
        hideLegend
        options={APPROACHES}
        value={journeyMode ? 'journey' : 'blend'}
        onChange={(value) => setJourneyMode(value === 'journey')}
        className="max-w-sm"
      />
      <div role="group" aria-label="Moods" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        {Object.keys(SCENES).map((mood) => (
          <MoodTile key={mood} mood={mood} selected={selectedMoods.includes(mood)} onToggle={() => toggleMood(mood)} />
        ))}
      </div>
      {journeyMode && (
        <section className="mt-10">
          <h2 className="text-h3 text-text-1">Journey order</h2>
          <p className="mt-1 text-body text-text-2">Choose at least two moods, then put them in playback order.</p>
          <ol className="mt-4 divide-y divide-line rounded-lg bg-surface-1 px-4 shadow-e2 empty:hidden">
            {selectedMoods.map((mood, index) => (
              <li key={mood} className="flex items-center gap-3 py-2.5">
                <span className="tnum w-5 text-body-sm text-text-3">{index + 1}</span>
                <span className="flex-1 text-body font-medium text-text-1">{mood}</span>
                <Button size="sm" variant="ghost" className="w-11 px-0" disabled={index === 0} onClick={() => moveMood(index, -1)} aria-label={`Move ${mood} up`}><ArrowUp className="h-4 w-4" /></Button>
                <Button size="sm" variant="ghost" className="w-11 px-0" disabled={index === selectedMoods.length - 1} onClick={() => moveMood(index, 1)} aria-label={`Move ${mood} down`}><ArrowDown className="h-4 w-4" /></Button>
              </li>
            ))}
          </ol>
        </section>
      )}
    </WizardShell>
  )
}
