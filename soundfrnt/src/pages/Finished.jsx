import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { ExternalLink, Share2 } from 'lucide-react'
import Button from '@/components/ui/Button'
import Landscape from '@/components/Landscape'
import EmptyState from '@/components/ui/EmptyState'
import useStore from '@/stores/useStore'
import { sceneForPlaylist } from '@/lib/scenes'
import { summarizeMatches, matchHeadline, missingToggleLabel } from '@/lib/matchSummary'

export default function Finished() {
  const navigate = useNavigate()
  const { playlist, startOver, addToast } = useStore()

  const cover = useMemo(() => playlist && sceneForPlaylist(playlist), [playlist])

  if (!playlist) {
    return (
      <EmptyState
        title="No playlist yet"
        description="Looks like you haven't sculpted one. Let's start fresh."
        action={<Button onClick={() => navigate('/choice')}>Create a playlist</Button>}
      />
    )
  }

  const name = playlist.playlist_name || 'Your Sound Sculptor Playlist'
  const embedUrl = `https://open.spotify.com/embed/playlist/${playlist.playlist_id}?theme=0`
  const tracks = Array.isArray(playlist.tracks) ? playlist.tracks : null
  const matches = playlist.source === 'ai' ? summarizeMatches(playlist.songs) : null

  async function handleShare() {
    const url = playlist.external_url
    if (!url) {
      addToast({ type: 'info', message: 'No shareable link is available yet.' })
      return
    }
    if (navigator.share) {
      try {
        await navigator.share({ title: name, url })
      } catch {
        /* user dismissed */
      }
    } else {
      try {
        await navigator.clipboard.writeText(url)
        addToast({ type: 'success', title: 'Link copied to clipboard' })
      } catch {
        addToast({ type: 'info', message: url })
      }
    }
  }

  function createAnother() {
    startOver()
    navigate('/choice')
  }

  return (
    <>
      <header className="relative h-[44vh] min-h-[280px] overflow-hidden"><Landscape scene={cover} /></header>
      <div className="mx-auto w-full max-w-content px-5 pb-20 sm:px-6">
        <div className="relative -mt-20 rounded-xl bg-surface-1 p-7 shadow-e3 sm:p-10 md:flex md:items-end md:justify-between md:gap-10">
          <div className="min-w-0">
            <p className="text-body-sm font-semibold text-primary">Saved to Spotify</p>
            <h1 className="mt-1 break-words text-h1 text-text-1">{name}</h1>
            <p className="mt-2 text-body text-text-2">
              A private playlist{playlist.total_matched ? ` with ${playlist.total_matched} ${playlist.total_matched === 1 ? 'song' : 'songs'}` : ''}, {playlist.source === 'ai' ? 'made from your description' : 'made from your moods'}.
            </p>
          </div>
          <div className="mt-6 flex shrink-0 flex-wrap gap-2.5 md:mt-0">
            {playlist.external_url && (
              <Button href={playlist.external_url} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" /> Open in Spotify</Button>
            )}
            <Button onClick={handleShare} variant="secondary"><Share2 className="h-4 w-4" /> Share</Button>
            <Button onClick={createAnother} variant="ghost">Create another</Button>
          </div>
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_400px] lg:gap-14">
          <div className="min-w-0">
            {tracks && (
              <ol className="divide-y divide-line border-y border-line">
                {tracks.map((t, i) => (
                  <li key={t.id || i} className="flex items-center gap-4 py-3">
                    <span className="tnum w-5 text-body-sm text-text-3">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body font-medium text-text-1">{t.name}</span>
                      <span className="block truncate text-body-sm text-text-3">{t.artist}</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
            {matches && (
              <div className="mt-6">
                <p className="text-body font-semibold text-text-1">{matchHeadline(matches)}</p>
                {matches.missing.length > 0 && (
                  <details className="mt-1 text-body-sm">
                    <summary className="cursor-pointer py-2 font-medium text-primary">{missingToggleLabel(matches)}</summary>
                    <ul className="mt-1 space-y-2">
                      {matches.missing.map((m, i) => (
                        <li key={`${m.title}-${i}`} className="flex flex-wrap justify-between gap-x-4 text-text-2">
                          <span className="min-w-0 break-words">{m.title} · {m.artist}</span>
                          <span className="text-text-3">{m.reason}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 text-text-3">The AI suggested these, but they couldn&apos;t be confirmed on Spotify, so they were left out rather than swapped for a different song.</p>
                  </details>
                )}
              </div>
            )}
          </div>
          <iframe
            title={`Spotify player for ${name}`}
            src={embedUrl}
            width="100%"
            height="420"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
            className="block rounded-lg border-0"
          />
        </div>
      </div>
    </>
  )
}
