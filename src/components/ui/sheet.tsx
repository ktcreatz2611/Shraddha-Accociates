import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { type ComponentPropsWithoutRef, type ReactNode } from 'react'

import { cn } from '@/lib/cn'

export const Sheet = Dialog.Root
export const SheetTrigger = Dialog.Trigger
export const SheetClose = Dialog.Close

interface SheetContentProps extends ComponentPropsWithoutRef<typeof Dialog.Content> {
  children: ReactNode
  title: string
  description?: string
  closeLabel?: string
}

/**
 * Accessible slide-over drawer built on Radix Dialog with focus trapping and Esc dismissal.
 */
export function SheetContent({
  children,
  className,
  title,
  description,
  closeLabel = 'Close navigation menu',
  ...props
}: SheetContentProps) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-navy/60 backdrop-blur-xs" />
      <Dialog.Content
        className={cn(
          'fixed inset-y-0 right-0 z-50 flex w-full max-w-xs flex-col border-l border-border-subtle bg-surface p-6 text-ink shadow-2xl focus:outline-none',
          className,
        )}
        {...props}
      >
        <div className="flex items-center justify-between gap-4 border-b border-border-subtle pb-4">
          <Dialog.Title className="font-display text-lg font-semibold text-ink">
            {title}
          </Dialog.Title>
          <Dialog.Close
            aria-label={closeLabel}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border-subtle bg-muted text-ink transition-colors hover:border-border-strong cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </Dialog.Close>
        </div>
        {description ? (
          <Dialog.Description className="sr-only">{description}</Dialog.Description>
        ) : (
          <Dialog.Description className="sr-only">
            Site navigation and theme controls
          </Dialog.Description>
        )}
        <div className="mt-6 flex flex-1 flex-col">{children}</div>
      </Dialog.Content>
    </Dialog.Portal>
  )
}
