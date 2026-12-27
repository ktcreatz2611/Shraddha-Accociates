import { AlertCircle, Loader2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import type { AdminProfile } from '@/features/admin-auth/auth-context'

interface ConfirmToggleActiveDialogProps {
  admin: AdminProfile | null
  open: boolean
  onOpenChange: (open: boolean) => void
  isPending: boolean
  serverError: string | null
  onConfirm: (admin: AdminProfile, nextActive: boolean) => Promise<void>
}

/**
 * Accessible confirmation dialog for deactivating or reactivating an admin partner account.
 */
export function ConfirmToggleActiveDialog({
  admin,
  open,
  onOpenChange,
  isPending,
  serverError,
  onConfirm,
}: ConfirmToggleActiveDialogProps) {
  if (!admin) return null

  const nextActive = !admin.is_active
  const actionLabel = nextActive ? 'Reactivate' : 'Deactivate'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={`${actionLabel} ${admin.full_name}?`}
        description={
          nextActive
            ? 'This partner will regain access to the Shraddha Associates admin portal immediately.'
            : 'This partner will immediately lose access to the admin portal and all write permissions at the database level.'
        }
        data-testid="confirm-toggle-active-dialog"
      >
        {serverError ? (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 px-3.5 py-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        ) : null}

        <p className="text-sm text-ink-secondary">
          Account: <span className="font-mono font-medium text-ink">{admin.email}</span>
        </p>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              onOpenChange(false)
            }}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant={nextActive ? 'primary' : 'secondary'}
            onClick={() => void onConfirm(admin, nextActive)}
            disabled={isPending}
            data-testid="confirm-toggle-active-button"
            className={
              !nextActive
                ? 'bg-red-700 text-white hover:bg-red-800 dark:bg-red-600 dark:text-white dark:hover:bg-red-700'
                : undefined
            }
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>{nextActive ? 'Reactivating…' : 'Deactivating…'}</span>
              </>
            ) : (
              <span>Confirm {actionLabel}</span>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
