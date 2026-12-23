import { cn } from '@/lib/cn'

export default function Badge({ className, ...props }) {
  return <span className={cn('inline-flex items-center gap-1.5 rounded-pill bg-primary-50 px-3 py-1 text-overline text-primary', className)} {...props} />
}
