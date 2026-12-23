import Landscape from '@/components/Landscape'
import { SCENES } from '@/lib/scenes'

export default function EmptyState({ title, description, action, mood = 'Calm' }) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-5 py-16 text-center">
      <div className="mb-8 aspect-[16/9] w-full overflow-hidden rounded-xl"><Landscape scene={SCENES[mood]} /></div>
      <h1 className="text-h2 text-text-1">{title}</h1>
      {description && <p className="mt-3 text-body text-text-2">{description}</p>}
      {action && <div className="mt-7">{action}</div>}
    </div>
  )
}
