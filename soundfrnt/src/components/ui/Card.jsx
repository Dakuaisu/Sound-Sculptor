import { cn } from '@/lib/cn'

export default function Card({ className, ...props }) {
  return <div className={cn('rounded-lg bg-surface-1 shadow-e2', className)} {...props} />
}
