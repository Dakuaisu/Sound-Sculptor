import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ArrowUp, ArrowDown } from 'lucide-react'
import WizardShell from '@/components/layout/WizardShell'
import Button from '@/components/ui/Button'
import Chip from '@/components/ui/Chip'
import useStore from '@/stores/useStore'

const MOODS = [
  { label: 'Happy', icon: '😊' },
  { label: 'Sad', icon: '😔' },
  { label: 'Excited', icon: '⚡' },
  { label: 'Calm', icon: '🌿' },
  { label: 'Energetic', icon: '🔥' },
  { label: 'Reflective', icon: '🌙' },
]

export default function MoodStep() {
  const navigate = useNavigate()
  const { selectedMoods, toggleMood, journeyMode, setJourneyMode, moveMood } = useStore()

  return (
    <WizardShell
      step={0}
      title="How are you feeling?"
      subtitle="Pick the moods that fit — choose as many as you like, or skip ahead."
      footer={
        <>
          <Button variant="ghost" onClick={() => navigate('/choice')}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <Button disabled={journeyMode && selectedMoods.length < 2} onClick={() => navigate('/create/sliders')}>
            Next <ArrowRight className="h-4 w-4" />
          </Button>
        </>
      }
    >
      <fieldset className="mb-6 space-y-2"><legend className="text-body-sm font-medium text-text-1">Mood approach</legend><label className="flex items-center gap-2 text-body-sm text-text-2"><input type="radio" name="mood-mode" checked={!journeyMode} onChange={() => setJourneyMode(false)} /> Blend moods</label><label className="flex items-center gap-2 text-body-sm text-text-2"><input type="radio" name="mood-mode" checked={journeyMode} onChange={() => setJourneyMode(true)} /> Ordered mood journey</label></fieldset>
      <div className="flex flex-wrap gap-3">
        {MOODS.map((m) => (
          <Chip
            key={m.label}
            icon={m.icon}
            selected={selectedMoods.includes(m.label)}
            onClick={() => toggleMood(m.label)}
            className="px-5 py-3 text-body"
          >
            {m.label}
          </Chip>
        ))}
      </div>
      {journeyMode && <div className="mt-8"><h2 className="text-h3 text-text-1">Journey order</h2><p className="mt-2 text-body-sm text-text-3">Choose at least two moods, then arrange the stages in playback order.</p><ol className="mt-4 space-y-2">{selectedMoods.map((mood, index) => <li key={mood} className="flex items-center gap-3 rounded-md border border-line bg-surface-1 p-3"><span className="tnum text-caption text-text-3">{index + 1}</span><span className="flex-1 text-body-sm text-text-1">{mood}</span><Button size="sm" variant="ghost" disabled={index === 0} onClick={() => moveMood(index, -1)} aria-label={`Move ${mood} up`}><ArrowUp className="h-4 w-4" /></Button><Button size="sm" variant="ghost" disabled={index === selectedMoods.length - 1} onClick={() => moveMood(index, 1)} aria-label={`Move ${mood} down`}><ArrowDown className="h-4 w-4" /></Button></li>)}</ol></div>}
    </WizardShell>
  )
}
