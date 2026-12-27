import { type LabelHTMLAttributes } from 'react'

import { cn } from '@/lib/cn'

export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean
}

/**
 * Accessible form label primitive with optional required marker.
 */
export function Label({ className, children, required = false, ...props }: LabelProps) {
  return (
    <label
      className={cn('inline-flex items-center gap-1 text-sm font-semibold text-ink', className)}
      {...props}
    >
      <span>{children}</span>
      {required ? (
        <span aria-hidden="true" className="text-accent-text">
          *
        </span>
      ) : null}
    </label>
  )
}
