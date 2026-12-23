import { useMemo, useState } from 'react'
import { Shuffle } from 'lucide-react'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import FeatureSlider from '@/components/ui/FeatureSlider'
import Landscape from '@/components/Landscape'
import Segmented from '@/components/ui/Segmented'
import { makeDemoDraft, swapDemoTrack } from '@/lib/demoCatalog'
import { blendScenes } from '@/lib/scenes'

const MOODS = { Calm: 20, Focus: 50, Energetic: 85 }

export default function Demo() {
  const [mood, setMood] = useState('Focus')
  const [energy, setEnergy] = useState(MOODS.Focus)
  const [draft, setDraft] = useState(null)
  const scene = useMemo(() => ({ ...blendScenes(['Calm', 'Energetic'], [1 - energy / 100, energy / 100]), wave: energy / 100 }), [energy])

  function chooseMood(value) {
    setMood(value)
    setEnergy(MOODS[value])
    setDraft(null)
  }

  return (
    <div className="mx-auto w-full max-w-content px-5 py-12 sm:px-6 md:py-16">
      <Badge>No login needed</Badge>
      <h1 className="mt-4 text-h1 text-text-1">Try the sample studio.</h1>
      <p className="mt-3 max-w-measure text-body-lg text-text-2">These songs are invented, so they don’t play, and nothing is sent to Spotify or OpenAI.</p>
      <div className="mt-10 grid items-start gap-5 lg:grid-cols-[1fr_400px]">
        <div className="h-56 overflow-hidden rounded-xl sm:h-80 lg:sticky lg:top-20 lg:h-[560px]"><Landscape scene={scene} fade={false} /></div>
        <div className="space-y-5">
          <Card className="space-y-7 p-6">
            <Segmented legend="Mood" options={Object.keys(MOODS).map((value) => ({ value, label: value }))} value={mood} onChange={chooseMood} />
            <FeatureSlider label="Energy" leftLabel="Calm" rightLabel="Energetic" value={energy} onChange={(value) => { setEnergy(value); setDraft(null) }} />
            <Button className="w-full" onClick={() => setDraft(makeDemoDraft(energy))}>Generate sample draft</Button>
          </Card>
          <div aria-live="polite">
            {draft && (
              <Card className="p-6">
                <h2 className="text-h3 text-text-1">Your sample draft</h2>
                <ol className="mt-3 divide-y divide-line">
                  {draft.tracks.map((track, index) => (
                    <li key={track.id} className="flex items-center gap-3 py-3">
                      <span className="tnum w-4 text-body-sm text-text-3">{index + 1}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-body font-medium text-text-1">{track.name}</p>
                        <p className="text-body-sm text-text-3">{track.artist}</p>
                      </div>
                      <Button size="sm" variant="secondary" onClick={() => setDraft((current) => swapDemoTrack(current, index, energy))}><Shuffle className="h-4 w-4" /> Swap <span className="sr-only">{track.name}</span></Button>
                    </li>
                  ))}
                </ol>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
