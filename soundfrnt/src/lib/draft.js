export function removeTrack(tracks, id) {
  return tracks.filter((track) => track.id !== id)
}

export function replaceTrack(tracks, id, replacement) {
  if (tracks.some((track) => track.id === replacement.id)) return tracks
  return tracks.map((track) => track.id === id ? replacement : track)
}

export function swapCandidate(tracks, id, candidates) {
  const replacement = candidates.find((candidate) => !tracks.some((track) => track.id === candidate.id))
  if (!replacement) return { tracks, candidates }
  return {
    tracks: replaceTrack(tracks, id, replacement),
    candidates: candidates.filter((candidate) => candidate.id !== replacement.id),
  }
}
