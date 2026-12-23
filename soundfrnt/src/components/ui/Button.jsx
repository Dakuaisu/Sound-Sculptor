import { forwardRef } from 'react'
import { cva } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/cn'

const buttonVariants = cva(
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-pill font-medium leading-tight transition duration-200 ease-out-soft active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-text-on-primary hover:bg-primary-600 active:bg-primary-700',
        secondary: 'bg-surface-2 text-text-1 hover:bg-surface-3',
        ghost: 'text-primary hover:bg-primary-50',
        light: 'bg-white text-text-1 hover:bg-primary-50',
        glass: 'glass text-text-1 hover:bg-white',
      },
      size: {
        sm: 'min-h-10 px-4 text-body-sm',
        md: 'min-h-11 px-5 text-body',
        lg: 'min-h-[52px] px-7 text-body',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  }
)

/**
 * @param {object} props
 * @param {'primary'|'secondary'|'ghost'|'light'|'glass'} [props.variant] - light and glass are for artwork
 * @param {'sm'|'md'|'lg'} [props.size]
 * @param {boolean} [props.loading]
 * @param {string} [props.href] - renders an <a> instead of <button>
 */
const Button = forwardRef(function Button(
  { className, variant, size, loading = false, disabled, href, children, ...props },
  ref
) {
  const classes = cn(buttonVariants({ variant, size }), className)
  if (href) {
    return <a ref={ref} href={href} className={classes} {...props}>{children}</a>
  }
  return (
    <button ref={ref} type="button" className={classes} disabled={disabled || loading} aria-busy={loading} {...props}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  )
})

export default Button
