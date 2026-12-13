import Link from 'next/link'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/cn'

type Variant = 'vote' | 'gold' | 'outline' | 'ghost' | 'subtle' | 'danger'
type Size = 'sm' | 'md' | 'lg'

const base =
  'relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold tracking-wide transition-all duration-300 ease-out-expo disabled:pointer-events-none disabled:opacity-50 select-none'

const variants: Record<Variant, string> = {
  vote:
    'bg-ember-500 text-white shadow-[0_10px_30px_-10px_rgb(229_9_20/0.7)] hover:bg-ember-400 hover:shadow-[0_14px_40px_-10px_rgb(229_9_20/0.85)] active:scale-[0.98]',
  gold:
    'bg-gradient-to-b from-gold-300 via-gold-500 to-gold-600 text-ink-950 shadow-[0_10px_30px_-12px_rgb(212_175_55/0.8)] hover:brightness-110 active:scale-[0.98]',
  outline:
    'border border-gold-500/50 text-gold-200 hover:border-gold-400 hover:bg-gold-500/10 hover:text-gold-100',
  ghost: 'text-ivory/80 hover:bg-white/5 hover:text-ivory',
  subtle: 'bg-white/[0.06] text-ivory hover:bg-white/[0.1] border border-white/10',
  danger: 'border border-ember-500/60 text-ember-300 hover:bg-ember-500/10',
}

const sizes: Record<Size, string> = {
  sm: 'h-9 px-4 text-xs',
  md: 'h-11 px-6 text-sm',
  lg: 'h-14 px-8 text-[0.95rem]',
}

export function buttonClass(variant: Variant = 'gold', size: Size = 'md', className?: string) {
  return cn(base, variants[variant], sizes[size], className)
}

type ButtonProps = ComponentProps<'button'> & { variant?: Variant; size?: Size; loading?: boolean }

export function Button({ variant = 'gold', size = 'md', loading, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button className={buttonClass(variant, size, className)} disabled={disabled || loading} {...rest}>
      {loading && <Spinner />}
      {children}
    </button>
  )
}

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: Variant; size?: Size; children: ReactNode }

export function ButtonLink({ variant = 'gold', size = 'md', className, children, ...rest }: ButtonLinkProps) {
  return (
    <Link className={buttonClass(variant, size, className)} {...rest}>
      {children}
    </Link>
  )
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent', className)}
    />
  )
}
