import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react'
import { type SyntheticEvent, useEffect, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import type { AdminProfile } from '@/features/admin-auth/auth-context'
import {
  type AdminRole,
  createAdminSchema,
  parsePhoneList,
  updateAdminSchema,
} from '@/features/admin-auth/schemas'
import type { ManageAdminPayload } from '@/features/admin-team/types'

interface AdminFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: 'create' | 'edit'
  initialAdmin?: AdminProfile | null
  isPending: boolean
  serverError: string | null
  onSubmit: (payload: ManageAdminPayload) => Promise<void>
}

interface FieldErrors {
  full_name?: string
  email?: string
  phones?: string
  role?: string
  password?: string
}

/**
 * Accessible modal dialog for creating a new admin or editing an existing partner's details.
 */
export function AdminFormDialog({
  open,
  onOpenChange,
  mode,
  initialAdmin = null,
  isPending,
  serverError,
  onSubmit,
}: AdminFormDialogProps) {
  const isEdit = mode === 'edit'

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phonesRaw, setPhonesRaw] = useState('')
  const [role, setRole] = useState<AdminRole>('partner_admin')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})

  useEffect(() => {
    if (!open) return
    if (isEdit && initialAdmin) {
      setFullName(initialAdmin.full_name)
      setEmail(initialAdmin.email)
      setPhonesRaw(initialAdmin.phones.join(', '))
      setRole(initialAdmin.role)
      setPassword('')
    } else {
      setFullName('')
      setEmail('')
      setPhonesRaw('')
      setRole('partner_admin')
      setPassword('')
    }
    setShowPassword(false)
    setFieldErrors({})
  }, [open, isEdit, initialAdmin])

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()

    const phones = parsePhoneList(phonesRaw)

    if (isEdit && initialAdmin) {
      const parsed = updateAdminSchema.safeParse({
        id: initialAdmin.id,
        full_name: fullName,
        phones,
        role,
      })

      if (!parsed.success) {
        const nextErrors: FieldErrors = {}
        for (const issue of parsed.error.issues) {
          const key = issue.path[0]
          if (key === 'full_name' && !nextErrors.full_name) nextErrors.full_name = issue.message
          if (key === 'phones' && !nextErrors.phones) nextErrors.phones = issue.message
          if (key === 'role' && !nextErrors.role) nextErrors.role = issue.message
        }
        setFieldErrors(nextErrors)
        return
      }

      setFieldErrors({})
      await onSubmit({ action: 'update_admin', ...parsed.data })
      return
    }

    const parsed = createAdminSchema.safeParse({
      full_name: fullName,
      email,
      phones,
      role,
      password,
    })

    if (!parsed.success) {
      const nextErrors: FieldErrors = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0]
        if (key === 'full_name' && !nextErrors.full_name) nextErrors.full_name = issue.message
        if (key === 'email' && !nextErrors.email) nextErrors.email = issue.message
        if (key === 'phones' && !nextErrors.phones) nextErrors.phones = issue.message
        if (key === 'role' && !nextErrors.role) nextErrors.role = issue.message
        if (key === 'password' && !nextErrors.password) nextErrors.password = issue.message
      }
      setFieldErrors(nextErrors)
      return
    }

    setFieldErrors({})
    await onSubmit({ action: 'create_admin', ...parsed.data })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={isEdit ? 'Edit Partner Admin' : 'Add New Admin'}
        description={
          isEdit
            ? 'Update partner display name, contact phone numbers, or assigned role.'
            : 'Create an authenticated partner account with immediate portal access.'
        }
        data-testid={isEdit ? 'edit-admin-dialog' : 'create-admin-dialog'}
      >
        {serverError ? (
          <div
            role="alert"
            data-testid="admin-form-server-error"
            className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 px-3.5 py-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        ) : null}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="admin-form-name" required>
              Full Name
            </Label>
            <Input
              id="admin-form-name"
              name="full_name"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value)
                if (fieldErrors.full_name) {
                  setFieldErrors((prev) => ({ ...prev, full_name: '' }))
                }
              }}
              placeholder="e.g. Amit Sharma"
              hasError={Boolean(fieldErrors.full_name)}
              aria-invalid={Boolean(fieldErrors.full_name)}
              aria-describedby={fieldErrors.full_name ? 'admin-form-name-error' : undefined}
              disabled={isPending}
            />
            {fieldErrors.full_name ? (
              <p
                id="admin-form-name-error"
                role="alert"
                className="text-xs font-medium text-red-700 dark:text-red-300"
              >
                {fieldErrors.full_name}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="admin-form-email" required={!isEdit}>
              Email Address
            </Label>
            <Input
              id="admin-form-email"
              name="email"
              type="email"
              autoComplete="off"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: '' }))
                }
              }}
              placeholder="partner@shraddhaassociates.in"
              hasError={Boolean(fieldErrors.email)}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'admin-form-email-error' : undefined}
              disabled={isPending || isEdit}
            />
            {isEdit ? (
              <p className="text-xs text-ink-muted">Email addresses cannot be changed here.</p>
            ) : null}
            {fieldErrors.email ? (
              <p
                id="admin-form-email-error"
                role="alert"
                className="text-xs font-medium text-red-700 dark:text-red-300"
              >
                {fieldErrors.email}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="admin-form-phones" required>
              Phone Number(s)
            </Label>
            <Input
              id="admin-form-phones"
              name="phones"
              value={phonesRaw}
              onChange={(e) => {
                setPhonesRaw(e.target.value)
                if (fieldErrors.phones) {
                  setFieldErrors((prev) => ({ ...prev, phones: '' }))
                }
              }}
              placeholder="e.g. 9811001122, 9811001133"
              hasError={Boolean(fieldErrors.phones)}
              aria-invalid={Boolean(fieldErrors.phones)}
              aria-describedby={
                fieldErrors.phones ? 'admin-form-phones-error' : 'admin-form-phones-hint'
              }
              disabled={isPending}
            />
            <p id="admin-form-phones-hint" className="text-xs text-ink-muted">
              Separate multiple phone numbers with commas.
            </p>
            {fieldErrors.phones ? (
              <p
                id="admin-form-phones-error"
                role="alert"
                className="text-xs font-medium text-red-700 dark:text-red-300"
              >
                {fieldErrors.phones}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="admin-form-role" required>
              Role
            </Label>
            <Select
              id="admin-form-role"
              name="role"
              value={role}
              onChange={(e) => {
                setRole(e.target.value === 'super_admin' ? 'super_admin' : 'partner_admin')
              }}
              disabled={isPending}
            >
              <option value="partner_admin">Partner Admin (Listings &amp; Inquiries)</option>
              <option value="super_admin">Super Admin (Full Team Management)</option>
            </Select>
          </div>

          {!isEdit ? (
            <div className="space-y-1.5">
              <Label htmlFor="admin-form-password" required>
                Initial Password
              </Label>
              <div className="relative">
                <Input
                  id="admin-form-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: '' }))
                    }
                  }}
                  placeholder="Minimum 10 characters"
                  className="pr-12"
                  hasError={Boolean(fieldErrors.password)}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={
                    fieldErrors.password ? 'admin-form-password-error' : 'admin-form-password-hint'
                  }
                  disabled={isPending}
                />
                <button
                  type="button"
                  onClick={() => {
                    setShowPassword((prev) => !prev)
                  }}
                  aria-label={showPassword ? 'Hide initial password' : 'Show initial password'}
                  aria-pressed={showPassword}
                  className="absolute top-0 right-0 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-r-lg text-ink-secondary transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus-ring)]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              <p id="admin-form-password-hint" className="text-xs text-ink-muted">
                Must be at least 10 characters. Share securely with the partner.
              </p>
              {fieldErrors.password ? (
                <p
                  id="admin-form-password-error"
                  role="alert"
                  className="text-xs font-medium text-red-700 dark:text-red-300"
                >
                  {fieldErrors.password}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-col-reverse gap-2 pt-3 sm:flex-row sm:justify-end">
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
              type="submit"
              variant="primary"
              disabled={isPending}
              data-testid="admin-form-submit"
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{isEdit ? 'Saving…' : 'Creating…'}</span>
                </>
              ) : (
                <span>{isEdit ? 'Save Changes' : 'Create Admin Account'}</span>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
