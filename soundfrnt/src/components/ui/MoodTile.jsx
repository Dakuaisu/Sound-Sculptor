import { Check } from 'lucide-react'
import Landscape from '@/components/Landscape'
import { SCENES, SCENE_INK } from '@/lib/scenes'
import { cn } from '@/lib/cn'

/** A mood as a place. With `onToggle` it is a checkbox; without, a picture with a name. */
export default function MoodTile({ mood, selected = false, onToggle, className }) {
  const Tag = onToggle ? 'button' : 'div'
  const control = onToggle ? { type: 'button', role: 'checkbox', 'aria-checked': selected, onClick: onToggle } : {}
  return (
    <Tag
      {...control}
      className={cn(
        'group relative block aspect-[4/3] w-full overflow-hidden rounded-lg text-left',
        onToggle && 'transition duration-200 ease-out-soft active:scale-[0.98]',
        selected && 'ring-[3px] ring-primary ring-offset-[3px] ring-offset-bg',
        className
      )}
    >
      <Landscape scene={SCENES[mood]} still className={cn('absolute inset-0', onToggle && 'transition-transform duration-[600ms] ease-out-soft group-hover:scale-[1.04]')} />
      {SCENE_INK[mood] === 'light' && <span className="absolute inset-x-0 top-0 h-3/5 bg-gradient-to-b from-[#0b1a22]/70 via-[#0b1a22]/50 to-transparent" />}
      <span className={cn('absolute left-4 top-3.5 text-body font-semibold', SCENE_INK[mood] === 'dark' ? 'text-text-1' : 'text-white')}>{mood}</span>
      {selected && (
        <span className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-pill bg-primary text-white">
          <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
        </span>
      )}
    </Tag>
  )
}
