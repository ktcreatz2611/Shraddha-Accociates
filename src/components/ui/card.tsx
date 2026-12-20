import { type HTMLAttributes } from 'react'

import { cn } from '@/lib/cn'

/**
 * Elevated architectural surface container.
 */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-border-subtle bg-surface text-ink shadow-[var(--shadow-card)]',
        className,
      )}
      {...props}
    />
  )
}

/**
 * Card header spacing wrapper.
 */
export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex flex-col gap-1.5 p-6 pb-3', className)} {...props} />
}

/**
 * Card heading typography wrapper.
 */
export function CardTitle({ children, className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn('font-display text-xl font-semibold tracking-tight text-ink', className)}
      {...props}
    >
      {children}
    </h3>
  )
}

/**
 * Card body content wrapper.
 */
export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-6 pt-2', className)} {...props} />
}
