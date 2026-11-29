export function removeTrack(tracks, id) {
  return tracks.filter((track) => track.id !== id)
}

export function replaceTrack(tracks, id, replacement) {
  if (tracks.some((track) => track.id === replacement.id)) return tracks
  return tracks.map((track) => track.id === id ? (track.stage ? { ...replacement, stage: track.stage } : replacement) : track)
}

export function nextCandidate(tracks, id, candidates) {
  const original = tracks.find((track) => track.id === id)
  return candidates.find((candidate) => (!original?.stage || candidate.stage === original.stage) && !tracks.some((track) => track.id === candidate.id))
}

export function isCurrentSwap(state, { version, track, candidate }) {
  const draft = state.draft
  return state.draftVersion === version && !!draft && draft.tracks.includes(track) &&
    !!draft.candidates?.includes(candidate) && !draft.tracks.some((item) => item.id === candidate.id)
}

export function swapCandidate(tracks, id, candidates, replacement = nextCandidate(tracks, id, candidates)) {
  if (!replacement) return { tracks, candidates }
  return {
    tracks: replaceTrack(tracks, id, replacement),
    candidates: candidates.filter((candidate) => candidate.id !== replacement.id),
  }
}
