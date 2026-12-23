import Landscape from '@/components/Landscape'

export function Loader({ message = 'Loading…' }) {
  return (
    <div className="flex min-h-[60vh] flex-1 items-center justify-center" role="status">
      <p className="animate-breathe text-body text-text-2">{message}</p>
    </div>
  )
}

/** Shown while a draft is built. It says what is being done, not how far along it is. */
export function GenerationLoader({ title, message, scene }) {
  return (
    <div className="mx-auto flex w-full max-w-measure flex-1 flex-col items-center justify-center px-5 py-14 text-center" role="status">
      <div className="aspect-[16/10] w-full overflow-hidden rounded-xl shadow-e3"><Landscape scene={scene} /></div>
      <h1 className="mt-10 animate-breathe text-h2 text-text-1">{title}</h1>
      <p className="mt-3 line-clamp-3 text-body text-text-2">{message}</p>
    </div>
  )
}
