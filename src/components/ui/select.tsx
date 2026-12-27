import { forwardRef, type SelectHTMLAttributes } from 'react'

import { cn } from '@/lib/cn'

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean
}

/**
 * Accessible native select primitive enforcing 44px minimum touch targets and WCAG AA contrast.
 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, hasError = false, children, ...props },
  ref,
) {
  return (
    <select
      ref={ref}
      className={cn(
        'min-h-[44px] w-full cursor-pointer rounded-lg border bg-surface px-3.5 py-2.5 text-sm text-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-60',
        hasError
          ? 'border-red-600 focus-visible:outline-red-600 dark:border-red-400 dark:focus-visible:outline-red-400'
          : 'border-border-strong hover:border-ink/40',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  )
})
