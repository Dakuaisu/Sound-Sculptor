import { cn } from '@/lib/cn'

/** Pill button that fills something in; `selected` marks the one in use. */
export default function Chip({ selected = false, children, className, ...props }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        'min-h-10 rounded-pill px-4 py-2 text-left text-body-sm transition duration-200 active:scale-[0.98]',
        selected ? 'bg-primary text-text-on-primary' : 'bg-surface-2 text-text-1 hover:bg-surface-3',
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}
