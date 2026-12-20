import { Slot } from '@radix-ui/react-slot'
import { type ButtonHTMLAttributes, forwardRef } from 'react'

import { cn } from '@/lib/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost'
export type ButtonSize = 'md' | 'lg' | 'icon'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  asChild?: boolean
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] hover:bg-[var(--accent-solid-hover)] shadow-sm',
  secondary:
    'bg-navy text-alabaster hover:bg-slate-brand dark:bg-alabaster dark:text-navy dark:hover:bg-muted',
  outline:
    'border border-border-strong bg-surface text-ink hover:bg-muted',
  ghost:
    'bg-transparent text-ink hover:bg-muted',
}

const sizeClasses: Record<ButtonSize, string> = {
  md: 'min-h-[44px] px-5 py-2.5 text-sm font-semibold',
  lg: 'min-h-[48px] px-6 py-3 text-base font-semibold',
  icon: 'min-h-[44px] min-w-[44px] p-2.5',
}

/**
 * Accessible button primitive enforcing 44px minimum touch targets and brand variants.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = 'primary', size = 'md', asChild = false, type = 'button', ...props },
  ref,
) {
  const Comp = asChild ? Slot : 'button'

  return (
    <Comp
      ref={ref}
      type={asChild ? undefined : type}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    />
  )
})
