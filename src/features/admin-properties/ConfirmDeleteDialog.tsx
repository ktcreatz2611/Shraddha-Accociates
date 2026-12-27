import { AlertTriangle, Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'

interface ConfirmDeleteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel?: string
  isDeleting: boolean
  errorMessage?: string | null
  onConfirm: () => void
  testId?: string
}

/**
 * Accessible confirmation modal for destructive property and media deletions.
 */
export function ConfirmDeleteDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Delete',
  isDeleting,
  errorMessage = null,
  onConfirm,
  testId = 'confirm-delete-dialog',
}: ConfirmDeleteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={title} description={description} data-testid={testId}>
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-xl border border-red-300/70 bg-red-50/80 p-3.5 text-sm text-red-900 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-100">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <p className="leading-relaxed">
              This action is permanent and will be recorded in the immutable admin audit log.
            </p>
          </div>

          {errorMessage ? (
            <div
              role="alert"
              className="rounded-lg border border-red-500/40 bg-red-50 px-3.5 py-2.5 text-sm text-red-800 dark:bg-red-950/50 dark:text-red-200"
            >
              {errorMessage}
            </div>
          ) : null}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onOpenChange(false)
              }}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              className="bg-red-700 text-white hover:bg-red-800 dark:bg-red-600 dark:text-white dark:hover:bg-red-500"
              onClick={onConfirm}
              disabled={isDeleting}
              data-testid={`${testId}-confirm`}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>{isDeleting ? 'Deleting…' : confirmLabel}</span>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
