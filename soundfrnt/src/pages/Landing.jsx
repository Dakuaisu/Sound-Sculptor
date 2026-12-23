import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import Button from '@/components/ui/Button'
import FeatureSlider from '@/components/ui/FeatureSlider'
import Landscape from '@/components/Landscape'
import MoodTile from '@/components/ui/MoodTile'
import Segmented from '@/components/ui/Segmented'
import FEATURE_RANGES from '@/lib/featureRanges.json'
import { demoTracks } from '@/lib/demoCatalog'
import { formatTarget, sliderTarget } from '@/lib/featureValues'
import { MOOD_PRESET } from '@/lib/manualGeneration'
import { besideText, SCENES, SCENE_INK, sceneForSliders } from '@/lib/scenes'
import { fadeUp, reveal, stagger } from '@/lib/motion'
import { cn } from '@/lib/cn'

const MOODS = Object.keys(SCENES)
const HERO_SCENES = Object.fromEntries(MOODS.map((mood) => [mood, besideText(SCENES[mood])]))
const TUNE = [
  { key: 'energy', label: 'Energy', left: 'Calm', right: 'Energetic' },
  { key: 'acousticness', label: 'Acousticness', left: 'Electronic', right: 'Acoustic' },
  { key: 'tempo', label: 'Tempo', left: 'Slow', right: 'Fast' },
]
const SAMPLE = [demoTracks[1], demoTracks[3], demoTracks[4], demoTracks[5]]

function Hero() {
  const navigate = useNavigate()
  const [mood, setMood] = useState('Calm')
  const dark = SCENE_INK[mood] === 'dark'
  return (
    <section className="relative flex min-h-[max(600px,calc(100svh-56px))] flex-col overflow-hidden">
      <Landscape scene={HERO_SCENES[mood]} className="absolute inset-0" />
      <div className={cn('pointer-events-none absolute inset-x-0 top-0 h-[85%] bg-gradient-to-b from-[#0b1a22]/60 via-[#0b1a22]/50 to-transparent transition-opacity duration-[900ms]', dark && 'opacity-0')} />
      <motion.div
        variants={stagger}
        initial="initial"
        animate="animate"
        className={cn('relative mx-auto w-full max-w-4xl px-5 pt-[clamp(3rem,9vh,6.5rem)] text-center transition-colors duration-[900ms]', dark ? 'text-text-1' : 'text-white')}
      >
        <motion.h1 variants={fadeUp} className="text-display">Playlists shaped by how you feel.</motion.h1>
        <motion.p variants={fadeUp} className="mx-auto mt-5 max-w-xl text-body-lg">
          Pick a mood or describe a moment. Keep the songs you love, then save the mix to Spotify.
        </motion.p>
        <motion.div variants={fadeUp} className="on-art mt-7 flex flex-wrap justify-center gap-3">
          <Button size="lg" onClick={() => navigate('/connect')}>Create a playlist</Button>
          <Button size="lg" variant="glass" onClick={() => navigate('/demo')}>Try the demo</Button>
        </motion.div>
      </motion.div>
      <div className="relative mt-auto px-4 pb-6 pt-10 sm:pb-9">
        <Segmented
          legend="Change the scene by mood"
          hideLegend
          options={MOODS.map((value) => ({ value, label: value }))}
          value={mood}
          onChange={setMood}
          className="mx-auto max-w-2xl"
          listClassName="glass max-sm:grid-flow-row max-sm:grid-cols-3"
        />
      </div>
    </section>
  )
}

function Chapter({ title, body, children, className }) {
  return (
    <section className={cn('px-5 py-20 sm:px-6 md:py-32', className)}>
      <div className="mx-auto max-w-content">
        <motion.div {...reveal} className="mx-auto max-w-3xl text-center">
          <h2 className="text-h1 text-text-1">{title}</h2>
          <p className="mx-auto mt-4 max-w-measure text-body-lg text-text-2">{body}</p>
        </motion.div>
        <motion.div {...reveal} className="mt-10 md:mt-16">{children}</motion.div>
      </div>
    </section>
  )
}

function Tune() {
  const [sliders, setSliders] = useState(MOOD_PRESET.Energetic)
  const scene = useMemo(() => sceneForSliders(sliders, ['Energetic']), [sliders])
  return (
    <div className="overflow-hidden rounded-xl bg-surface-1 shadow-e3 md:grid md:grid-cols-[1.35fr_1fr]">
      <div className="h-64 sm:h-80 md:h-auto"><Landscape scene={scene} fade={false} /></div>
      <div className="flex flex-col justify-center gap-6 p-6 sm:p-10">
        {TUNE.map(({ key, label, left, right }) => (
          <FeatureSlider
            key={key}
            label={label}
            leftLabel={left}
            rightLabel={right}
            value={sliders[key]}
            valueText={formatTarget(key, sliderTarget(sliders[key], FEATURE_RANGES[key]))}
            onChange={(value) => setSliders((current) => ({ ...current, [key]: value }))}
          />
        ))}
      </div>
    </div>
  )
}

export default function Landing() {
  const navigate = useNavigate()
  return (
    <>
      <Hero />

      <Chapter title="Start with a mood." body="Choose one, blend a few, or put them in order and let the playlist travel from one to the next.">
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
          {MOODS.map((mood) => <MoodTile key={mood} mood={mood} className="rounded-lg lg:rounded-xl" />)}
        </div>
      </Chapter>

      <Chapter
        title="Then move the weather."
        body="Seven sliders set the sound you’re after, and the landscape changes with them. Behind it, 1.2 million tracks are searched for the closest match."
        className="bg-surface-1"
      >
        <Tune />
      </Chapter>

      <section className="px-5 py-20 sm:px-6 md:py-32">
        <div className="mx-auto grid max-w-content gap-5 lg:grid-cols-2">
          <motion.div {...reveal} className="relative flex min-h-[480px] flex-col overflow-hidden rounded-xl p-7 text-white sm:min-h-[560px] sm:p-10">
            <Landscape scene={HERO_SCENES.Reflective} className="absolute inset-0" />
            <div className="absolute inset-x-0 top-0 h-3/4 bg-gradient-to-b from-[#12142a]/70 to-transparent" />
            <h2 className="relative max-w-sm text-h1">Or just say it.</h2>
            <p className="relative mt-4 max-w-sm text-body-lg">Describe the moment. AI suggests the songs, and each one is checked on Spotify before you see it.</p>
            <p className="glass relative mt-auto rounded-lg p-5 text-body-lg text-text-1">“Warm acoustic songs for a rainy train ride”</p>
          </motion.div>

          <motion.div {...reveal} className="flex min-h-[480px] flex-col rounded-xl bg-surface-1 p-7 shadow-e2 sm:min-h-[560px] sm:p-10">
            <h2 className="max-w-sm text-h1 text-text-1">Nothing saves until you say so.</h2>
            <p className="mt-4 max-w-sm text-body-lg text-text-2">Rename it. Swap a song. Remove another. Your draft stays yours.</p>
            <ul aria-label="Sample draft with invented tracks" className="mt-auto divide-y divide-line pt-8">
              {SAMPLE.map((track, i) => (
                <li key={track.id} className="flex items-center gap-4 py-3">
                  <span className="tnum w-4 text-body-sm text-text-3">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body font-medium text-text-1">{track.name}</span>
                    <span className="block truncate text-body-sm text-text-3">{track.artist}</span>
                  </span>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      </section>

      <section className="relative overflow-hidden">
        <Landscape scene={SCENES.Energetic} className="absolute inset-0" />
        <div className="absolute inset-x-0 top-0 h-[85%] bg-gradient-to-b from-[#14283a]/75 via-[#14283a]/45 to-transparent" />
        <motion.div {...reveal} className="on-art relative mx-auto flex min-h-[600px] max-w-3xl flex-col items-center px-5 pt-20 text-center text-white md:min-h-[720px] md:pt-28">
          <h2 className="text-display">What does today sound like?</h2>
          <Button size="lg" variant="light" className="mt-8" onClick={() => navigate('/connect')}>Create a playlist</Button>
        </motion.div>
      </section>
    </>
  )
}
