import { useId } from 'react'
import { cn } from '@/lib/cn'

/**
 * Pick one of a few options, on native radio inputs.
 * @param {object} props
 * @param {string} props.legend - always read out; shown unless hideLegend
 * @param {{value:string,label:string}[]} props.options
 */
export default function Segmented({ legend, hideLegend = false, options, value, onChange, className, listClassName }) {
  const name = useId()
  return (
    <fieldset className={className}>
      <legend className={hideLegend ? 'sr-only' : 'mb-2 text-body-sm font-semibold text-text-1'}>{legend}</legend>
      <div className={cn('grid auto-cols-fr grid-flow-col rounded-[24px] bg-surface-2 p-1', listClassName)}>
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              'relative flex min-h-10 cursor-pointer items-center justify-center rounded-[20px] px-3 text-center text-body-sm font-medium transition duration-200 has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-primary',
              value === option.value ? 'bg-white text-text-1 shadow-e2' : 'text-text-2 hover:text-text-1'
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="absolute inset-0 cursor-pointer appearance-none opacity-0"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
