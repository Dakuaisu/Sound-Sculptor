export function removeTrack(tracks, id) {
  return tracks.filter((track) => track.id !== id)
}

export function replaceTrack(tracks, id, replacement) {
  if (tracks.some((track) => track.id === replacement.id)) return tracks
  return tracks.map((track) => track.id === id ? replacement : track)
}
