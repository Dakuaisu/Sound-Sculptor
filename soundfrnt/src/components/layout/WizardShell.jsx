import Stepper from '@/components/ui/Stepper'
import { cn } from '@/lib/cn'

const STEPS = ['Mood', 'Preview', 'Fine-tune (optional)']

/** Shared frame for the mood path: progress, heading, content and a sticky action bar. */
export default function WizardShell({ step, title, subtitle, children, footer, wide = false }) {
  return (
    <div className={cn('mx-auto flex w-full flex-1 flex-col px-5 pt-8 sm:px-6 sm:pt-12', wide ? 'max-w-content' : 'max-w-3xl')}>
      <Stepper steps={STEPS} current={step} />
      <h1 className="mt-10 text-h1 text-text-1">{title}</h1>
      {subtitle && <p className="mt-3 max-w-measure text-body-lg text-text-2">{subtitle}</p>}
      <div className="mt-9 flex-1">{children}</div>
      <div className="glass sticky bottom-0 z-10 -mx-5 mt-10 flex items-center justify-between gap-3 border-t border-line px-5 py-3.5 sm:mx-0 sm:mb-8 sm:bottom-4 sm:rounded-pill sm:border sm:px-3.5 sm:shadow-e2">
        {footer}
      </div>
    </div>
  )
}
