import { type HTMLAttributes } from 'react'

import { cn } from '@/lib/cn'

export type BadgeVariant = 'default' | 'accent' | 'gold' | 'outline'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
}

const variantClasses: Record<BadgeVariant, string> = {
  default: 'bg-muted text-ink border border-border-subtle',
  accent: 'bg-[var(--accent-tint)] text-accent-text border border-copper/30',
  gold: 'bg-gold/15 text-gold-text border border-gold/40',
  outline: 'bg-transparent text-ink-secondary border border-border-strong',
}

/**
 * Compact semantic label badge with WCAG AA contrast in both Light and Dark themes.
 */
export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tracking-wide',
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  )
}
