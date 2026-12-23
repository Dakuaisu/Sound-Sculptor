import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import Button from '@/components/ui/Button'
import Landscape from '@/components/Landscape'
import { SCENES } from '@/lib/scenes'
import { reveal } from '@/lib/motion'

const STEPS = [
  ['Say how it should feel', 'Choose moods, or describe a moment in your own words. Both lead to the same place: a draft you can edit.'],
  ['We find the songs', 'Moods become seven audio targets, matched against 1.2 million indexed tracks. Descriptions go to an AI model, and every suggestion is checked on Spotify.'],
  ['You decide what stays', 'Rename the draft, swap or remove songs, and fine-tune the mix. It becomes a private Spotify playlist only when you save it.'],
]

const FACTS = [
  ['The mood catalog ends in 2020.', 'It is a snapshot of releases through December 18, 2020. Described playlists aren’t limited to it.'],
  ['Missing songs are shown, not swapped.', 'If an AI suggestion can’t be found on Spotify, you see its name and can ask for alternatives.'],
  ['Spotify access is invite-only for now.', 'The app runs in Spotify’s development mode, so its owner has to add your account. The demo is open to everyone.'],
]

export default function About() {
  const navigate = useNavigate()
  return (
    <>
      <header className="mx-auto w-full max-w-4xl px-5 pb-12 pt-16 text-center sm:px-6 md:pb-16 md:pt-24">
        <h1 className="text-display text-text-1">A feeling is a place to start.</h1>
        <p className="mx-auto mt-6 max-w-measure text-body-lg text-text-2">Sound Sculptor turns a mood or a sentence into a Spotify playlist you can shape before you keep it.</p>
      </header>
      <div className="mx-auto w-full max-w-[1400px] sm:px-6">
        <div className="h-[46vh] min-h-[300px] overflow-hidden sm:rounded-xl md:h-[560px]"><Landscape scene={SCENES.Happy} /></div>
      </div>

      <section className="mx-auto w-full max-w-content px-5 py-20 sm:px-6 md:py-32">
        <h2 className="sr-only">How it works</h2>
        <ol className="space-y-14 md:space-y-20">
          {STEPS.map(([title, body], i) => (
            <motion.li key={title} {...reveal} className="grid gap-3 md:grid-cols-2 md:gap-12">
              <h3 className="text-h1 text-text-1"><span className="text-primary">{i + 1}.</span> {title}</h3>
              <p className="max-w-measure text-body-lg text-text-2 md:pt-2">{body}</p>
            </motion.li>
          ))}
        </ol>
      </section>

      <section className="bg-surface-1 px-5 py-20 sm:px-6 md:py-28">
        <div className="mx-auto max-w-content">
          <h2 className="text-h1 text-text-1">Good to know.</h2>
          <dl className="mt-10 grid gap-10 md:grid-cols-3">
            {FACTS.map(([term, detail]) => (
              <div key={term}>
                <dt className="text-h3 text-text-1">{term}</dt>
                <dd className="mt-2 text-body text-text-2">{detail}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-14 flex flex-wrap gap-3">
            <Button size="lg" onClick={() => navigate('/connect')}>Create a playlist</Button>
            <Button size="lg" variant="secondary" onClick={() => navigate('/demo')}>Try the demo</Button>
          </div>
        </div>
      </section>
    </>
  )
}
