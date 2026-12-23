import { useState } from 'react'
import Button from '@/components/ui/Button'
import api from '@/services/api'
import { addAlternative, applyRetryBatch, hasOverlongMetadata, retryBatch } from '@/lib/aiRecovery'
import useStore from '@/stores/useStore'

export default function AiRecovery({ draft, draftVersion }) {
  const [pending, setPending] = useState(null)
  const [choices, setChoices] = useState(null)
  const { setDraft, setError } = useStore()
  const batch = retryBatch(draft.songs)
  const isCurrent = () => useStore.getState().draftVersion === draftVersion

  async function retryFailedSearches() {
    setPending('retry')
    try {
      const result = await api.retryAiSearch(batch.map(({ title, artist }) => ({ title, artist })))
      const current = useStore.getState()
      if (current.draftVersion === draftVersion) setDraft(applyRetryBatch(current.draft, batch, result.songs))
    } catch (error) {
      if (isCurrent()) setError(error.message)
    } finally {
      setPending(null)
    }
  }

  async function alternatives(song, index) {
    setPending(index)
    setChoices(null)
    try {
      const result = await api.getAiAlternatives(song.title, song.artist)
      if (isCurrent()) setChoices({ index, tracks: result.tracks })
    } catch (error) {
      if (isCurrent()) setError(error.message)
    } finally {
      setPending(null)
    }
  }

  function chooseAlternative(index, track) {
    const current = useStore.getState()
    if (current.draftVersion === draftVersion) setDraft(addAlternative(current.draft, index, track))
    setChoices(null)
  }

  return (
    <section className="mt-10" aria-label="Songs that weren’t added" aria-live="polite">
      <h2 className="mb-3 text-h3 text-text-1">Not in your draft</h2>
      {batch.length > 0 && (
        <Button size="sm" variant="secondary" loading={pending === 'retry'} disabled={pending !== null} onClick={retryFailedSearches}>
          {batch.length === 1 ? 'Retry search' : `Retry all failed searches (${batch.length})`}
        </Button>
      )}
      {draft.songs.map((song, index) => song.status !== 'matched' && (
        <div key={`${song.title}-${index}`} className="mt-3 rounded-lg bg-surface-1 p-4 shadow-e2">
          <p className="break-words text-body font-medium text-text-1">{song.title} · {song.artist}</p>
          <p className="mt-1 text-body-sm text-text-3">
            {song.status === 'invalid_metadata' || hasOverlongMetadata(song)
              ? 'The title or artist exceeds 200 characters. Generate a new draft or search for a replacement.'
              : song.status === 'search_failed' ? 'Spotify search failed temporarily.' : 'Not found on Spotify.'}
            {song.alternative && ` You chose ${song.alternative.name} as an alternative.`}
          </p>
          {song.status === 'not_found' && !hasOverlongMetadata(song) && (
            <Button className="mt-2" size="sm" variant="secondary" loading={pending === index} disabled={pending !== null} onClick={() => alternatives(song, index)}>
              Request alternatives
            </Button>
          )}
          {choices?.index === index && (
            <div className="mt-3">
              <p className="text-body-sm text-text-3">Choose an alternative to add it; none is added automatically.</p>
              {choices.tracks.length === 0 && <p className="mt-2 text-body-sm text-text-3">No alternatives were matched. Try again later.</p>}
              <ul className="mt-2 space-y-2">
                {choices.tracks.map((track) => (
                  <li key={track.id}>
                    <Button className="w-full justify-start whitespace-normal rounded-sm py-2 text-left" size="sm" variant="ghost" disabled={draft.tracks.some((item) => item.id === track.id)} onClick={() => chooseAlternative(index, track)}>
                      Add {track.name} · {track.artist}
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ))}
    </section>
  )
}
