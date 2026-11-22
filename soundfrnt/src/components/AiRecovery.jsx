import { useState } from 'react'
import Button from '@/components/ui/Button'
import api from '@/services/api'
import { addAlternative, applyRetry } from '@/lib/aiRecovery'
import useStore from '@/stores/useStore'

export default function AiRecovery({ draft }) {
  const [pending, setPending] = useState(null)
  const [choices, setChoices] = useState(null)
  const { setDraft, setError } = useStore()

  async function retry(song, index) {
    setPending(index)
    try {
      const result = await api.retryAiSearch([{ title: song.title, artist: song.artist }])
      const current = useStore.getState().draft
      if (current) setDraft(applyRetry(current, index, result.songs[0]))
    } catch (error) {
      setError(error.message)
    } finally {
      setPending(null)
    }
  }

  async function alternatives(song, index) {
    setPending(index)
    setChoices(null)
    try {
      const prompt = `Suggest different released songs similar to ${song.title.slice(0, 150)} by ${song.artist.slice(0, 150)}.`
      const result = await api.generateAiPlaylist(prompt)
      setChoices({ index, tracks: result.tracks })
    } catch (error) {
      setError(error.message)
    } finally {
      setPending(null)
    }
  }

  return <div className="mt-3 space-y-4" aria-live="polite">{draft.songs.map((song, index) => song.status !== 'matched' && <div key={`${song.title}-${index}`} className="rounded-md border border-line bg-surface-1 p-3">
    <p className="break-words text-body-sm text-text-2">{song.title} · {song.artist}</p>
    <p className="mt-1 text-caption text-text-3">{song.status === 'search_failed' ? 'Spotify search failed temporarily.' : 'Not found on Spotify.'}{song.alternative && ` You chose ${song.alternative.name} as an alternative.`}</p>
    {song.status === 'search_failed' ? <Button className="mt-2" size="sm" variant="secondary" loading={pending === index} disabled={pending !== null} onClick={() => retry(song, index)}>Retry search</Button> : <Button className="mt-2" size="sm" variant="secondary" loading={pending === index} disabled={pending !== null} onClick={() => alternatives(song, index)}>Request alternatives</Button>}
    {choices?.index === index && <div className="mt-3"><p className="text-caption text-text-3">Choose an alternative to add it; none is added automatically.</p>{choices.tracks.length === 0 && <p className="mt-2 text-caption text-text-3">No alternatives were matched. Try again later.</p>}<ul className="mt-2 space-y-2">{choices.tracks.map((track) => <li key={track.id}><Button className="h-auto max-w-full whitespace-normal py-2 text-left" size="sm" variant="ghost" disabled={draft.tracks.some((item) => item.id === track.id)} onClick={() => { const current = useStore.getState().draft; if (current) setDraft(addAlternative(current, index, track)); setChoices(null) }}>Add {track.name} · {track.artist}</Button></li>)}</ul></div>}
  </div>)}</div>
}
