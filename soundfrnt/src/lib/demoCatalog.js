export const demoTracks = [
  { id: 'demo-1', name: 'Cloud Lanterns', artist: 'The Quiet Map', energy: 8 },
  { id: 'demo-2', name: 'Still Water Window', artist: 'Mira Vale', energy: 18 },
  { id: 'demo-3', name: 'Paper Constellations', artist: 'Northbound Finch', energy: 27 },
  { id: 'demo-4', name: 'Soft Focus', artist: 'The Quiet Map', energy: 36 },
  { id: 'demo-5', name: 'Amber Desk Light', artist: 'Mira Vale', energy: 44 },
  { id: 'demo-6', name: 'Small Hours Atlas', artist: 'Silver Orchard', energy: 52 },
  { id: 'demo-7', name: 'Copper Skies', artist: 'Northbound Finch', energy: 61 },
  { id: 'demo-8', name: 'Electric Footprints', artist: 'Silver Orchard', energy: 70 },
  { id: 'demo-9', name: 'Bright Side Street', artist: 'Velvet Compass', energy: 79 },
  { id: 'demo-10', name: 'Orbit Runner', artist: 'Velvet Compass', energy: 88 },
  { id: 'demo-11', name: 'Comet Parade', artist: 'Neon Harbor', energy: 96 },
]

function rankedTracks(energy) {
  return [...demoTracks].sort((a, b) => Math.abs(a.energy - energy) - Math.abs(b.energy - energy))
}

export function makeDemoDraft(energy) {
  const tracks = rankedTracks(energy).slice(0, 4)
  return { tracks, history: tracks.map((track) => [track.id]) }
}

export function swapDemoTrack(draft, index, energy) {
  const { tracks, history } = draft
  const eligible = rankedTracks(energy).filter((track) => !tracks.some((item) => item.id === track.id))
  if (!eligible.length || !tracks[index]) return draft
  const unseen = eligible.find((track) => !history[index].includes(track.id))
  const replacement = unseen || eligible[0]
  const seen = unseen ? history[index] : [tracks[index].id]
  return {
    tracks: tracks.map((track, i) => i === index ? replacement : track),
    history: history.map((ids, i) => i === index ? [...seen, replacement.id] : ids),
  }
}
