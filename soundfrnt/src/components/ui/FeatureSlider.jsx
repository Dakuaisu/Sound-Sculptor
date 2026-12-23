
/**
 * Audio-feature slider on a native range input.
 * @param {object} props
 * @param {number} props.value 0-100
 * @param {string} [props.valueText] - value in real units, e.g. "112 BPM"
 * @param {(v:number)=>void} props.onChange
 */
export default function FeatureSlider({ label, leftLabel, rightLabel, value, valueText, onChange, className }) {
  const position = Math.max(0, Math.min(100, value))
  const shown = valueText || `${position}%`
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-body font-semibold text-text-1">{label}</span>
        <span className="tnum text-body-sm text-text-2">{shown}</span>
      </div>
      <input
        type="range"
        min="0"
        max="100"
        value={position}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={`${label}: ${leftLabel} to ${rightLabel}`}
        aria-valuetext={shown}
        className="range"
        style={{ '--value': position / 100 }}
      />
      <div className="-mt-1 flex justify-between text-caption text-text-3">
        <span>{leftLabel}</span>
        <span>{rightLabel}</span>
      </div>
    </div>
  )
}
