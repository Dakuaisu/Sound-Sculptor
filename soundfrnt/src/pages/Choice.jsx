import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import Landscape from '@/components/Landscape'
import { besideText, SCENES } from '@/lib/scenes'
import { cn } from '@/lib/cn'

const PATHS = [
  { to: '/create/mood', title: 'Pick moods', body: 'Preview a mix, then fine-tune it if you like.', action: 'Choose moods', scene: besideText(SCENES.Calm), ink: 'text-text-1' },
  { to: '/create/ai', title: 'Describe it', body: 'Write a sentence and let AI suggest the songs.', action: 'Start writing', scene: besideText(SCENES.Reflective), ink: 'text-white', shade: true },
]

export default function Choice() {
  return (
    <div className="mx-auto flex w-full max-w-content flex-1 flex-col justify-center px-5 py-12 sm:px-6 md:py-16">
      <h1 className="text-center text-h1 text-text-1">How do you want to start?</h1>
      <div className="mt-10 grid gap-5 md:grid-cols-2">
        {PATHS.map((path) => (
          <Link key={path.to} to={path.to} className={cn('group relative flex min-h-[320px] flex-col overflow-hidden rounded-xl p-7 transition duration-200 ease-out-soft active:scale-[0.99] sm:min-h-[460px] sm:p-9', path.ink)}>
            <Landscape scene={path.scene} className="absolute inset-0 transition-transform duration-[600ms] ease-out-soft group-hover:scale-[1.03]" />
            {path.shade && <span className="absolute inset-x-0 top-0 h-2/3 bg-gradient-to-b from-[#12142a]/60 to-transparent" />}
            <h2 className="relative text-h1">{path.title}</h2>
            <p className="relative mt-2 max-w-xs text-body-lg">{path.body}</p>
            <span className="glass relative mt-auto inline-flex min-h-11 items-center gap-2 self-start rounded-pill px-5 text-body font-medium text-text-1">{path.action} <ArrowRight className="h-4 w-4" /></span>
          </Link>
        ))}
      </div>
    </div>
  )
}
