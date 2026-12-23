import { useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Check } from 'lucide-react'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Landscape from '@/components/Landscape'
import { Loader } from '@/components/ui/Loader'
import useStore from '@/stores/useStore'
import { connectMessage } from '@/lib/auth'
import { SCENES } from '@/lib/scenes'

function SpotifyGlyph({ className }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.5 17.3a.75.75 0 0 1-1.03.25c-2.82-1.72-6.37-2.11-10.55-1.16a.75.75 0 1 1-.33-1.46c4.57-1.04 8.5-.59 11.66 1.34.36.22.47.69.25 1.03zm1.47-3.27a.94.94 0 0 1-1.29.31c-3.23-1.99-8.16-2.56-11.98-1.4a.94.94 0 1 1-.55-1.8c4.37-1.33 9.8-.69 13.51 1.59.44.27.58.85.31 1.3zm.13-3.4C15.78 8.23 8.9 8 5.1 9.16a1.12 1.12 0 1 1-.65-2.15c4.37-1.33 11.96-1.07 16.2 1.45a1.12 1.12 0 1 1-1.15 1.92z" />
    </svg>
  )
}

const PERMS = [
  'Create private playlists in your Spotify account',
  'Read your public profile and display name',
  'We never post, follow, or delete without you asking',
]

export default function Connect() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, authReady, authError } = useStore()
  const from = location.state?.from || '/choice'
  const message = connectMessage(location.search, authError)

  useEffect(() => {
    if (authReady && isAuthenticated) navigate(from, { replace: true })
  }, [authReady, isAuthenticated, from, navigate])

  if (!authReady || isAuthenticated) {
    return <Loader message="Checking your Spotify connection…" />
  }

  return (
    <div className="flex flex-1 items-center justify-center px-5 py-12 sm:px-6 md:py-16">
      <Card className="w-full max-w-4xl overflow-hidden rounded-xl shadow-e3 md:grid md:grid-cols-2">
        <div className="h-44 sm:h-56 md:h-auto"><Landscape scene={SCENES.Calm} /></div>
        <div className="p-7 sm:p-10">
          <h1 className="text-h2 text-text-1">Connect your Spotify</h1>
          <p className="mt-3 text-body text-text-2">Your playlists are saved to your own account, and only when you ask.</p>
          {message && <p role="alert" className="mt-6 rounded-md bg-danger-bg p-4 text-body-sm text-text-1">{message}</p>}
          <ul className="my-7 space-y-3">
            {PERMS.map((perm) => (
              <li key={perm} className="flex items-start gap-3 text-body-sm text-text-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                {perm}
              </li>
            ))}
          </ul>
          <Button href="/api/connect" size="lg" className="w-full bg-[#1DB954] text-black hover:bg-[#1ed760] active:bg-[#1aa84c]">
            <SpotifyGlyph className="h-5 w-5" /> Connect with Spotify
          </Button>
          <p className="mt-4 text-center text-caption text-text-3">You&apos;ll sign in on Spotify&apos;s site.</p>
        </div>
      </Card>
    </div>
  )
}
