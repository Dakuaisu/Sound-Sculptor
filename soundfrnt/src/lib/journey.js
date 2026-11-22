export function moveStage(stages, index, direction) {
  const next = index + direction
  if (next < 0 || next >= stages.length) return stages
  const reordered = [...stages]
  ;[reordered[index], reordered[next]] = [reordered[next], reordered[index]]
  return reordered
}

export function updateStage(stages, mood, sliders) {
  return { ...stages, [mood]: sliders }
}

export function combineStageResults(stages) {
  const selected = []
  const seen = new Set()
  for (const stage of stages) {
    for (const id of stage.recommended_song_ids) {
      if (!seen.has(id)) {
        selected.push({ id, stage: stage.mood })
        seen.add(id)
      }
    }
  }
  const candidates = []
  const candidateKeys = new Set()
  for (const stage of stages) {
    for (const id of stage.candidate_song_ids) {
      const key = `${stage.mood}:${id}`
      if (!seen.has(id) && !candidateKeys.has(key)) {
        candidates.push({ id, stage: stage.mood })
        candidateKeys.add(key)
      }
    }
  }
  return { selected, candidates }
}
