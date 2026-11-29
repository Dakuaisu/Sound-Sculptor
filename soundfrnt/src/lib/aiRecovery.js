// Matches the input bound on /api/ai/retry.
const RETRY_LIMIT = 30
const MAX_METADATA_LEN = 200

export function hasOverlongMetadata({ title, artist }) {
  return [title, artist].some((value) => Array.from(value.trim()).length > MAX_METADATA_LEN)
}

export function retryBatch(songs) {
  return songs.flatMap((song, index) =>
    song.status === 'search_failed' && !hasOverlongMetadata(song)
      ? [{ index, title: song.title, artist: song.artist }] : []
  ).slice(0, RETRY_LIMIT)
}

export function applyRetryBatch(draft, batch, results) {
  return batch.reduce((current, { index }, i) =>
    results[i] ? applyRetry(current, index, results[i]) : current, draft)
}

export function applyRetry(draft, index, result) {
  const original = draft.songs[index]
  if (original?.status !== 'search_failed' || original.title !== result.title || original.artist !== result.artist) return draft
  const songs = draft.songs.map((song, i) => i === index ? result : song)
  const track = result.track
  const canAdd = result.status === 'matched' && track && !draft.tracks.some((item) => item.id === track.id) && !(draft.excludedIds || []).includes(track.id)
  return { ...draft, songs, tracks: canAdd ? [...draft.tracks, track] : draft.tracks }
}

export function addAlternative(draft, index, track) {
  if (draft.songs[index]?.status !== 'not_found' || draft.tracks.some((item) => item.id === track.id)) return draft
  return {
    ...draft,
    tracks: [...draft.tracks, track],
    songs: draft.songs.map((song, i) => i === index ? { ...song, alternative: track } : song),
  }
}
