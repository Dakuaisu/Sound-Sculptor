import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ListMusic, Search, Trash2 } from 'lucide-react'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import EmptyState from '@/components/ui/EmptyState'
import AiRecovery from '@/components/AiRecovery'
import api from '@/services/api'
import { isCurrentSwap, nextCandidate, removeTrack, replaceTrack, swapCandidate } from '@/lib/draft'
import { matchHeadline, summarizeMatches } from '@/lib/matchSummary'
import { formatTarget } from '@/lib/featureValues'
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

  if (!draft) return <EmptyState icon={ListMusic} title="No draft yet" description="Create a draft to review it here." action={<Button onClick={() => navigate('/choice')}>Get started</Button>} />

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

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:py-14">
      <h1 className="text-h1 text-text-1">Review your draft</h1>
      <p className="mt-2 text-body text-text-3">Nothing is saved to Spotify until you choose Save playlist.</p>
      <label className="mt-8 block text-body-sm font-medium text-text-1" htmlFor="draft-name">Playlist name</label>
      <input id="draft-name" value={draft.playlist_name} maxLength={200} onChange={(event) => setDraft({ ...draft, playlist_name: event.target.value })} className="mt-2 w-full rounded-md border border-line bg-surface-2 px-4 py-3 text-body text-text-1" />
      {matches && <p className="mt-4 text-body-sm text-text-2">{matchHeadline(matches)}. Matching results describe the original suggestions.</p>}
      {matches?.missing.length > 0 && <AiRecovery key={draftVersion} draft={draft} draftVersion={draftVersion} />}
      {draft.unavailableIds?.length > 0 && <p className="mt-4 text-body-sm text-text-3">{draft.unavailableIds.length} indexed tracks were unavailable on Spotify and left out.</p>}
      {draft.targetFeatures && <details className="mt-4 text-body-sm text-text-2"><summary className="cursor-pointer">Your requested targets</summary><p className="mt-2 text-caption text-text-3">Nearest matches are selected across all dimensions; individual tracks may differ. The indexed catalog ends December 18, 2020.</p><ul className="mt-2 space-y-1">{Object.entries(draft.targetFeatures).map(([key, value]) => <li key={key} className="capitalize">{key}: {formatTarget(key, value)}</li>)}</ul></details>}
      {draft.journeyStages && <p className="mt-4 text-body-sm text-text-2">Journey order: {draft.journeyStages.map((stage) => stage.mood).join(' → ')}. Repeated tracks appear only in their first stage.</p>}
      <Card className="mt-6 p-4 sm:p-5">
        {draft.tracks.length === 0 && <p className="text-body-sm text-text-3">No tracks are available in this draft.</p>}
        <ol className="space-y-4">
          {draft.tracks.map((track, index) => (
            <li key={track.id} className="border-b border-line pb-4 last:border-0 last:pb-0">
              <div className="flex flex-wrap items-center gap-3">
                <span className="tnum text-caption text-text-3">{index + 1}</span>
                <div className="min-w-0 flex-1 basis-3/4 sm:basis-auto"><p className="break-words text-body-sm font-medium text-text-1">{track.name}</p><p className="break-words text-caption text-text-3">{track.artist}{track.stage ? ` · ${track.stage}` : ''}</p></div>
                {draft.candidates?.some((candidate) => (!track.stage || candidate.stage === track.stage) && !draft.tracks.some((item) => item.id === candidate.id)) && <Button size="sm" variant="secondary" loading={activeSwap?.track === track} disabled={activeSwap !== null} onClick={() => swap(track)} aria-label={`Swap suggestion for ${track.name}`}>Swap</Button>}
                <Button size="sm" variant="secondary" onClick={() => showReplacement(track)}>Replace <span className="sr-only">{track.name}</span></Button>
                <Button size="sm" variant="ghost" onClick={() => updateTracks(removeTrack(draft.tracks, track.id))} aria-label={`Remove ${track.name}`}><Trash2 className="h-4 w-4" /></Button>
              </div>
              {replacing === track.id && <div className="mt-4">
                <form onSubmit={search} className="flex gap-2"><input aria-label={`Search replacement for ${track.name}`} value={query} maxLength={200} onChange={(event) => setQuery(event.target.value)} className="min-w-0 flex-1 rounded-md border border-line bg-surface-2 px-3 py-2 text-body-sm text-text-1" /><Button size="sm" type="submit" loading={searching}><Search className="h-4 w-4" /> Search</Button></form>
                <ul className="mt-2 space-y-2">{results.map((result) => <li key={result.id}><Button className="h-auto max-w-full whitespace-normal break-words py-2 text-left" size="sm" variant="ghost" disabled={draft.tracks.some((item) => item.id === result.id)} onClick={() => { updateTracks(replaceTrack(draft.tracks, track.id, result)); showReplacement(null) }}>{result.name} · {result.artist}</Button></li>)}</ul>
                <Button size="sm" variant="ghost" onClick={() => showReplacement(null)}>Cancel replacement</Button>
              </div>}
            </li>
          ))}
        </ol>
      </Card>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap gap-3"><Button variant="ghost" onClick={() => navigate(draft.source === 'ai' ? '/create/ai' : '/create/mood')}>Back</Button>{draft.source === 'manual' && <Button variant="secondary" onClick={() => navigate('/create/sliders')}>Fine-tune this mix</Button>}</div><Button onClick={save} loading={savingVersion === draftVersion} disabled={!draft.tracks.length || !draft.playlist_name.trim()}>Save playlist to Spotify</Button></div>
    </div>
  )
}
