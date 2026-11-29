import { useState } from 'react'
import { Music2, Shuffle } from 'lucide-react'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import Chip from '@/components/ui/Chip'
import FeatureSlider from '@/components/ui/FeatureSlider'
import { makeDemoDraft, swapDemoTrack } from '@/lib/demoCatalog'

const MOODS = { Calm: 20, Focus: 50, Energetic: 85 }

export default function Demo() {
  const [mood, setMood] = useState('Focus')
  const [energy, setEnergy] = useState(MOODS.Focus)
  const [draft, setDraft] = useState(null)

  function chooseMood(value) {
    setMood(value)
    setEnergy(MOODS[value])
    setDraft(null)
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:py-14">
      <Badge variant="primary">No login needed</Badge>
      <h1 className="mt-4 text-h1 text-text-1">Try the sample studio</h1>
      <p className="mt-3 text-body text-text-3">Explore a small fictional catalog in your browser. These are invented tracks, not playable songs, and nothing is saved or sent to Spotify or OpenAI.</p>
      <Card className="mt-8 space-y-6 p-5 sm:p-6">
        <div><h2 className="text-h3 text-text-1">Choose a mood</h2><div className="mt-4 flex flex-wrap gap-2">{Object.keys(MOODS).map((value) => <Chip key={value} selected={mood === value} onClick={() => chooseMood(value)}>{value}</Chip>)}</div></div>
        <FeatureSlider label="Energy" leftLabel="Calm" rightLabel="Energetic" value={energy} onChange={(value) => { setEnergy(value); setDraft(null) }} />
        <Button onClick={() => setDraft(makeDemoDraft(energy))}>Generate sample draft</Button>
      </Card>
      {draft && <Card className="mt-6 p-5 sm:p-6" aria-live="polite">
        <h2 className="text-h3 text-text-1">Your sample draft</h2>
        <p className="mt-2 text-body-sm text-text-3">Swap any track to explore another fictional match.</p>
        <ol className="mt-5 space-y-4">{draft.tracks.map((track, index) => <li key={track.id} className="flex flex-wrap items-center gap-3"><span className="tnum text-caption text-text-3">{index + 1}</span><Music2 className="h-4 w-4 text-primary-300" aria-hidden="true" /><div className="min-w-0 flex-1"><p className="text-body-sm font-medium text-text-1">{track.name}</p><p className="text-caption text-text-3">{track.artist}</p></div><Button size="sm" variant="secondary" onClick={() => setDraft((current) => swapDemoTrack(current, index, energy))}><Shuffle className="h-4 w-4" /> Swap <span className="sr-only">{track.name}</span></Button></li>)}</ol>
      </Card>}
    </div>
  )
}
