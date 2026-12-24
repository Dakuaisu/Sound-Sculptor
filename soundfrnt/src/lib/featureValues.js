export function sliderTarget(position, [min, max]) {
  return min + (position / 100) * (max - min)
}

export function formatTarget(key, value) {
  if (key === 'tempo') return `${Math.round(value)} BPM`
  if (key === 'loudness') return `${value.toFixed(1).replace(/^-0\.0$/, '0.0')} dB`
  return `${Math.round(value * 100)}%`
}
