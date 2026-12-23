import { cn } from '@/lib/cn'

/** Where you are in the wizard. `current` is a zero-based index. */
export default function Stepper({ steps, current }) {
  return (
    <nav aria-label="Progress">
      <ol className="flex gap-2">
        {steps.map((step, i) => (
          <li key={step} aria-current={i === current ? 'step' : undefined} className="flex-1">
            <span className={cn('block h-1 rounded-pill', i <= current ? 'bg-primary' : 'bg-surface-3')} />
            <span className={cn('mt-2 block text-caption', i === current ? 'font-semibold text-text-1' : 'text-text-3')}>{step}</span>
          </li>
        ))}
      </ol>
    </nav>
  )
}
