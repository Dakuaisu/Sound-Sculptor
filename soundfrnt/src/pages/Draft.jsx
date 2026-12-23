import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Trash2 } from 'lucide-react'
import Button from '@/components/ui/Button'
import EmptyState from '@/components/ui/EmptyState'
import Landscape from '@/components/Landscape'
import AiRecovery from '@/components/AiRecovery'
import api from '@/services/api'
import { isCurrentSwap, nextCandidate, removeTrack, replaceTrack, swapCandidate } from '@/lib/draft'
import { matchHeadline, summarizeMatches } from '@/lib/matchSummary'
import { formatTarget } from '@/lib/featureValues'
import { sceneForPlaylist } from '@/lib/scenes'
import useStore from '@/stores/useStore'

export default function Draft() {
  const navigate = useNavigate()
  const { draft, draftVersion, savingVersion, setDraft, beginSave, endSave, completeSave, setError, addToast } = useStore()
  const [replacing, setReplacing] = useState(null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const searchId = useRef(0)
  const [swapping, setSwapping] = useState(null)
  const activeSwap = swapping?.version === draftVersion ? swapping : null

  // The cover belongs to the generated mix, so renaming or swapping songs must not repaint it.
  const cover = useMemo(() => {
    const current = useStore.getState().draft
    return current && sceneForPlaylist(current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftVersion])

  if (!draft) return <EmptyState title="No draft yet" description="Create a draft to review it here." action={<Button onClick={() => navigate('/choice')}>Get started</Button>} />

  const matches = summarizeMatches(draft.songs)

  function updateTracks(tracks) {
    const removed = draft.tracks.filter((track) => !tracks.some((item) => item.id === track.id)).map((track) => track.id)
    setDraft({ ...draft, tracks, excludedIds: [...new Set([...(draft.excludedIds || []), ...removed])] })
  }

  function showReplacement(track) {
    searchId.current += 1
    setSearching(false)
    setResults([])
    setReplacing(track?.id ?? null)
    if (track) setQuery(`${track.name} ${track.artist}`)
  }

  async function search(event) {
    event.preventDefault()
    if (!query.trim()) return
    const id = ++searchId.current
    const isCurrent = () => id === searchId.current && useStore.getState().draftVersion === draftVersion
    setSearching(true)
    try {
      const response = await api.searchTracks(query)
      if (isCurrent()) setResults(response.tracks)
    } catch (error) {
      if (isCurrent()) setError(error.message)
    } finally {
      if (id === searchId.current) setSearching(false)
    }
  }

  async function swap(track) {
    const candidate = nextCandidate(draft.tracks, track.id, draft.candidates)
    if (!candidate) return
    const pending = { version: draftVersion, track, candidate }
    const isCurrent = () => isCurrentSwap(useStore.getState(), pending)
    const controller = new AbortController()
    const unsubscribe = useStore.subscribe((state) => {
      if (!isCurrentSwap(state, pending)) controller.abort()
    })
    setSwapping(pending)
    try {
      const { tracks: [resolved] } = await api.getTracks([candidate.id], controller.signal)
      if (!isCurrent()) return
      const current = useStore.getState().draft
      if (resolved) {
        setDraft({ ...current, ...swapCandidate(current.tracks, track.id, current.candidates, resolved) })
      } else {
        setDraft({ ...current, candidates: current.candidates.filter((item) => item.id !== candidate.id) })
        addToast({ title: 'Suggestion unavailable', message: 'That suggestion is no longer on Spotify. Try Swap again.' })
      }
    } catch (error) {
      if (isCurrent()) setError(error.message)
    } finally {
      unsubscribe()
      setSwapping((current) => current === pending ? null : current)
    }
  }

  async function save() {
    if (!draft.tracks.length || !draft.playlist_name.trim() || !beginSave(draftVersion)) return
    const path = window.location.pathname
    try {
      const playlist = await api.createPlaylist(draft.tracks.map((track) => track.id), draft.playlist_name.trim())
      const cleared = completeSave(draftVersion, draft, playlist)
      if (cleared && window.location.pathname === path) navigate('/finished')
      else if (!cleared && useStore.getState().draftVersion === draftVersion) {
        addToast({ title: 'Playlist saved', message: 'Your newer edits are still in this draft.' })
      }
    } catch (error) {
      if (useStore.getState().draftVersion === draftVersion) setError(error.message)
    } finally {
      endSave(draftVersion)
    }
  }

  const canSwap = (track) => draft.candidates?.some((candidate) => (!track.stage || candidate.stage === track.stage) && !draft.tracks.some((item) => item.id === candidate.id))

  return (
    <div className="mx-auto w-full max-w-content px-5 py-8 sm:px-6 md:py-14">
      <div className="grid gap-8 lg:grid-cols-[360px_1fr] lg:gap-14">
        <div className="lg:sticky lg:top-20 lg:self-start">
          <div className="h-40 overflow-hidden rounded-xl shadow-e2 sm:h-56 lg:h-[300px]"><Landscape scene={cover} /></div>
          <h1 className="mt-7 text-h2 text-text-1">Review your draft</h1>
          <p className="mt-2 text-body text-text-2">Nothing is saved to Spotify until you choose Save playlist.</p>
          <label className="mb-2 mt-6 block text-body-sm font-semibold text-text-1" htmlFor="draft-name">Playlist name</label>
          <input id="draft-name" value={draft.playlist_name} maxLength={200} onChange={(event) => setDraft({ ...draft, playlist_name: event.target.value })} className="field" />
          <div className="mt-5 flex flex-col gap-2.5">
            <Button size="lg" onClick={save} loading={savingVersion === draftVersion} disabled={!draft.tracks.length || !draft.playlist_name.trim()}>Save playlist to Spotify</Button>
            {draft.source === 'manual' && <Button variant="secondary" onClick={() => navigate('/create/sliders')}>Fine-tune this mix</Button>}
            <Button variant="ghost" onClick={() => navigate(draft.source === 'ai' ? '/create/ai' : '/create/mood')}>Back</Button>
          </div>
        </div>

        <div className="min-w-0">
          {matches && <p className="mb-4 text-body text-text-2"><span className="font-semibold text-text-1">{matchHeadline(matches)}.</span> This describes the original suggestions.</p>}
          {draft.journeyStages && <p className="mb-4 text-body text-text-2"><span className="font-semibold text-text-1">{draft.journeyStages.map((stage) => stage.mood).join(' → ')}.</span> Repeated songs appear only in their first stage.</p>}
          {draft.unavailableIds?.length > 0 && <p className="mb-4 text-body-sm text-text-3">{draft.unavailableIds.length} indexed tracks were unavailable on Spotify and left out.</p>}

          {draft.tracks.length === 0 && <p className="text-body text-text-2">No tracks are available in this draft.</p>}
          <ol className="divide-y divide-line border-y border-line empty:hidden">
            {draft.tracks.map((track, index) => (
              <li key={track.id} className="py-3.5">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="tnum w-5 shrink-0 text-body-sm text-text-3">{index + 1}</span>
                  <div className="min-w-0 flex-1 basis-[calc(100%-3rem)] sm:basis-0">
                    <p className="break-words text-body font-medium text-text-1">{track.name}</p>
                    <p className="break-words text-body-sm text-text-3">{track.artist}{track.stage ? ` · ${track.stage}` : ''}</p>
                  </div>
                  <div className="ml-9 flex items-center gap-2 sm:ml-0">
                    {canSwap(track) && <Button size="sm" variant="secondary" loading={activeSwap?.track === track} disabled={activeSwap !== null} onClick={() => swap(track)} aria-label={`Swap suggestion for ${track.name}`}>Swap</Button>}
                    <Button size="sm" variant="secondary" onClick={() => showReplacement(track)}>Replace <span className="sr-only">{track.name}</span></Button>
                    <Button size="sm" variant="ghost" className="w-11 px-0 text-text-3 hover:text-danger" onClick={() => updateTracks(removeTrack(draft.tracks, track.id))} aria-label={`Remove ${track.name}`}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
                {replacing === track.id && (
                  <div className="mt-4 rounded-lg bg-surface-1 p-4 shadow-e2">
                    <form onSubmit={search} className="flex gap-2">
                      <input aria-label={`Search replacement for ${track.name}`} value={query} maxLength={200} onChange={(event) => setQuery(event.target.value)} className="field min-w-0 flex-1 py-2" />
                      <Button type="submit" loading={searching}><Search className="h-4 w-4" /> Search</Button>
                    </form>
                    <ul className="mt-2">
                      {results.map((result) => (
                        <li key={result.id}>
                          <Button className="w-full justify-start whitespace-normal break-words rounded-sm py-2 text-left" size="sm" variant="ghost" disabled={draft.tracks.some((item) => item.id === result.id)} onClick={() => { updateTracks(replaceTrack(draft.tracks, track.id, result)); showReplacement(null) }}>{result.name} · {result.artist}</Button>
                        </li>
                      ))}
                    </ul>
                    <Button size="sm" variant="ghost" onClick={() => showReplacement(null)}>Cancel replacement</Button>
                  </div>
                )}
              </li>
            ))}
          </ol>

          {matches?.missing.length > 0 && <AiRecovery key={draftVersion} draft={draft} draftVersion={draftVersion} />}
          {draft.targetFeatures && (
            <details className="mt-6 text-body-sm text-text-2">
              <summary className="cursor-pointer py-2 font-medium text-primary">Your requested targets</summary>
              <p className="mt-1 text-text-3">The nearest matches are chosen across all of these at once, so single songs may differ. The catalog ends December 18, 2020.</p>
              <ul className="mt-3 grid gap-x-8 gap-y-1.5 sm:grid-cols-2">{Object.entries(draft.targetFeatures).map(([key, value]) => <li key={key} className="flex justify-between capitalize"><span>{key}</span><span className="tnum normal-case text-text-1">{formatTarget(key, value)}</span></li>)}</ul>
            </details>
          )}
        </div>
      </div>
    </div>
  )
}
