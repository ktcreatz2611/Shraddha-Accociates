import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  CheckCircle2,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { type AdminProfile, useAuth } from '@/features/admin-auth/auth-context'
import { AdminFormDialog } from '@/features/admin-team/AdminFormDialog'
import {
  ADMIN_PROFILES_QUERY_KEY,
  fetchAdminProfiles,
  invokeManageAdmin,
} from '@/features/admin-team/api'
import { ConfirmToggleActiveDialog } from '@/features/admin-team/ConfirmToggleActiveDialog'
import type { ManageAdminPayload } from '@/features/admin-team/types'

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

function StatusPill({ isActive }: { isActive: boolean }) {
  return isActive ? (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
      Active
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-800/80 dark:text-slate-300">
      <span className="h-1.5 w-1.5 rounded-full bg-slate-500 dark:bg-slate-400" />
      Inactive
    </span>
  )
}

/**
 * Partner & Admin Team management directory (`/admin/team`).
 * Full management for `super_admin`; read-only directory for `partner_admin`.
 */
export function AdminTeamPage() {
  const { profile: currentAdmin, refreshProfile } = useAuth()
  const queryClient = useQueryClient()
  const isSuperAdmin = currentAdmin?.role === 'super_admin'

  const [formOpen, setFormOpen] = useState(false)
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create')
  const [editingAdmin, setEditingAdmin] = useState<AdminProfile | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const [toggleTarget, setToggleTarget] = useState<AdminProfile | null>(null)
  const [toggleOpen, setToggleOpen] = useState(false)
  const [toggleError, setToggleError] = useState<string | null>(null)

  const [feedback, setFeedback] = useState<string | null>(null)

  const {
    data: admins = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ADMIN_PROFILES_QUERY_KEY,
    queryFn: fetchAdminProfiles,
  })

  const mutation = useMutation({
    mutationFn: (payload: ManageAdminPayload) => invokeManageAdmin(payload),
    onSuccess: async (updatedAdmin, payload) => {
      await queryClient.invalidateQueries({ queryKey: ADMIN_PROFILES_QUERY_KEY })
      if (currentAdmin?.id === updatedAdmin.id) {
        await refreshProfile()
      }

      if (payload.action === 'create_admin') {
        setFeedback(`Created partner account for ${updatedAdmin.full_name}.`)
        setFormOpen(false)
      } else if (payload.action === 'update_admin') {
        setFeedback(`Updated details for ${updatedAdmin.full_name}.`)
        setFormOpen(false)
      } else {
        setFeedback(
          updatedAdmin.is_active
            ? `Reactivated ${updatedAdmin.full_name}.`
            : `Deactivated ${updatedAdmin.full_name}. Access revoked immediately.`,
        )
        setToggleOpen(false)
      }
    },
  })

  function openCreateDialog() {
    setFormMode('create')
    setEditingAdmin(null)
    setFormError(null)
    setFeedback(null)
    setFormOpen(true)
  }

  function openEditDialog(admin: AdminProfile) {
    setFormMode('edit')
    setEditingAdmin(admin)
    setFormError(null)
    setFeedback(null)
    setFormOpen(true)
  }

  function openToggleDialog(admin: AdminProfile) {
    setToggleTarget(admin)
    setToggleError(null)
    setFeedback(null)
    setToggleOpen(true)
  }

  async function handleFormSubmit(payload: ManageAdminPayload) {
    setFormError(null)
    try {
      await mutation.mutateAsync(payload)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save admin account.')
    }
  }

  async function handleConfirmToggle(admin: AdminProfile, nextActive: boolean) {
    setToggleError(null)
    try {
      await mutation.mutateAsync({
        action: 'toggle_active',
        id: admin.id,
        is_active: nextActive,
      })
    } catch (err) {
      setToggleError(err instanceof Error ? err.message : 'Unable to update account status.')
    }
  }

  return (
    <div data-testid="admin-team-route" className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="accent">Team &amp; Access</Badge>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Partner Team Management
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-secondary sm:text-base">
            {isSuperAdmin
              ? 'Manage authorized Shraddha Associates partners, assign roles, and control active portal access.'
              : 'Read-only partner directory. Contact a Super Admin to add, edit, or deactivate accounts.'}
          </p>
        </div>

        {isSuperAdmin ? (
          <Button
            variant="primary"
            onClick={openCreateDialog}
            data-testid="add-admin-button"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add New Admin</span>
          </Button>
        ) : null}
      </div>

      {feedback ? (
        <div
          role="status"
          data-testid="admin-team-feedback"
          className="flex items-center justify-between gap-3 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => {
              setFeedback(null)
            }}
            aria-label="Dismiss message"
            className="min-h-[32px] cursor-pointer rounded px-2 text-xs font-semibold underline hover:no-underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {isLoading ? (
        <Card data-testid="admin-team-loading">
          <CardContent className="space-y-4 py-6">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="flex items-center justify-between gap-4 border-b border-border-subtle pb-4 last:border-b-0 last:pb-0"
              >
                <div className="space-y-2">
                  <div className="h-4 w-40 animate-pulse rounded bg-muted" />
                  <div className="h-3 w-56 animate-pulse rounded bg-muted" />
                </div>
                <div className="h-7 w-24 animate-pulse rounded-full bg-muted" />
              </div>
            ))}
          </CardContent>
        </Card>
      ) : isError ? (
        <Card data-testid="admin-team-error">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <AlertCircle className="h-8 w-8 text-red-700 dark:text-red-300" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-ink">
              Unable to load partner team
            </h2>
            <p className="max-w-md text-sm text-ink-secondary">
              {error instanceof Error ? error.message : 'An unexpected error occurred.'}
            </p>
            <Button variant="outline" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </CardContent>
        </Card>
      ) : admins.length === 0 ? (
        <Card data-testid="admin-team-empty">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <Users className="h-8 w-8 text-ink-muted" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-ink">
              No partner accounts found
            </h2>
            <p className="text-sm text-ink-secondary">
              Add your first partner admin to begin managing Shraddha Associates listings.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-[var(--shadow-card)] md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border-subtle bg-muted/60 text-xs font-semibold tracking-wider text-ink-muted uppercase">
                    <th scope="col" className="px-5 py-3.5">
                      Partner
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Role
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Phone(s)
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Status
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Added
                    </th>
                    {isSuperAdmin ? (
                      <th scope="col" className="px-5 py-3.5 text-right">
                        Actions
                      </th>
                    ) : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {admins.map((admin) => {
                    const isSelf = currentAdmin?.id === admin.id
                    return (
                      <tr
                        key={admin.id}
                        data-testid={`admin-row-${admin.email}`}
                        className="transition-colors hover:bg-muted/35"
                      >
                        <td className="px-5 py-4 align-middle">
                          <div className="flex flex-col">
                            <span className="inline-flex items-center gap-2 font-semibold text-ink">
                              <span>{admin.full_name}</span>
                              {isSelf ? (
                                <Badge variant="outline" className="px-2 py-0 text-[11px]">
                                  You
                                </Badge>
                              ) : null}
                            </span>
                            <span className="font-mono text-xs text-ink-secondary">
                              {admin.email}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4 align-middle">
                          <Badge variant={admin.role === 'super_admin' ? 'gold' : 'default'}>
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {admin.role === 'super_admin' ? 'Super Admin' : 'Partner Admin'}
                            </span>
                          </Badge>
                        </td>
                        <td className="px-5 py-4 align-middle">
                          {admin.phones.length > 0 ? (
                            <div className="flex flex-col gap-0.5 font-mono text-xs text-ink-secondary">
                              {admin.phones.map((phone) => (
                                <a
                                  key={phone}
                                  href={`tel:+91${phone.replace(/\D/g, '')}`}
                                  className="hover:text-accent-text hover:underline"
                                >
                                  {phone}
                                </a>
                              ))}
                            </div>
                          ) : (
                            <span className="text-ink-muted">—</span>
                          )}
                        </td>
                        <td className="px-5 py-4 align-middle">
                          <StatusPill isActive={admin.is_active} />
                        </td>
                        <td className="px-5 py-4 align-middle text-xs text-ink-secondary">
                          {formatDate(admin.created_at)}
                        </td>
                        {isSuperAdmin ? (
                          <td className="px-5 py-4 text-right align-middle">
                            <div className="inline-flex items-center justify-end gap-2">
                              <Button
                                variant="outline"
                                size="md"
                                onClick={() => {
                                  openEditDialog(admin)
                                }}
                                aria-label={`Edit ${admin.full_name}`}
                                data-testid={`edit-admin-${admin.email}`}
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Edit</span>
                              </Button>
                              <Button
                                variant="outline"
                                size="md"
                                onClick={() => {
                                  openToggleDialog(admin)
                                }}
                                disabled={isSelf && admin.is_active}
                                title={
                                  isSelf && admin.is_active
                                    ? 'You cannot deactivate your own account'
                                    : undefined
                                }
                                aria-label={
                                  admin.is_active
                                    ? `Deactivate ${admin.full_name}`
                                    : `Reactivate ${admin.full_name}`
                                }
                                data-testid={`toggle-active-${admin.email}`}
                              >
                                {admin.is_active ? (
                                  <>
                                    <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Deactivate</span>
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Reactivate</span>
                                  </>
                                )}
                              </Button>
                            </div>
                          </td>
                        ) : null}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile cards */}
          <div className="space-y-4 md:hidden">
            {admins.map((admin) => {
              const isSelf = currentAdmin?.id === admin.id
              return (
                <Card key={admin.id} data-testid={`admin-card-${admin.email}`}>
                  <CardContent className="space-y-3 pt-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="inline-flex flex-wrap items-center gap-2 font-semibold text-ink">
                          <span>{admin.full_name}</span>
                          {isSelf ? (
                            <Badge variant="outline" className="px-2 py-0 text-[11px]">
                              You
                            </Badge>
                          ) : null}
                        </p>
                        <p className="truncate font-mono text-xs text-ink-secondary">
                          {admin.email}
                        </p>
                      </div>
                      <StatusPill isActive={admin.is_active} />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={admin.role === 'super_admin' ? 'gold' : 'default'}>
                        {admin.role === 'super_admin' ? 'Super Admin' : 'Partner Admin'}
                      </Badge>
                      <span className="text-xs text-ink-muted">
                        Added {formatDate(admin.created_at)}
                      </span>
                    </div>

                    {admin.phones.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-3 text-xs text-ink-secondary">
                        <Phone className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
                        {admin.phones.map((phone) => (
                          <a
                            key={phone}
                            href={`tel:+91${phone.replace(/\D/g, '')}`}
                            className="font-mono underline-offset-4 hover:underline"
                          >
                            {phone}
                          </a>
                        ))}
                      </div>
                    ) : null}

                    {isSuperAdmin ? (
                      <div className="flex flex-wrap gap-2 border-t border-border-subtle pt-3">
                        <Button
                          variant="outline"
                          size="md"
                          className="flex-1"
                          onClick={() => {
                            openEditDialog(admin)
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="md"
                          className="flex-1"
                          onClick={() => {
                            openToggleDialog(admin)
                          }}
                          disabled={isSelf && admin.is_active}
                        >
                          {admin.is_active ? (
                            <>
                              <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Deactivate</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Reactivate</span>
                            </>
                          )}
                        </Button>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </>
      )}

      {isSuperAdmin ? (
        <>
          <AdminFormDialog
            open={formOpen}
            onOpenChange={(open) => {
              setFormOpen(open)
              if (!open) setFormError(null)
            }}
            mode={formMode}
            initialAdmin={editingAdmin}
            isPending={mutation.isPending}
            serverError={formError}
            onSubmit={handleFormSubmit}
          />
          <ConfirmToggleActiveDialog
            admin={toggleTarget}
            open={toggleOpen}
            onOpenChange={(open) => {
              setToggleOpen(open)
              if (!open) setToggleError(null)
            }}
            isPending={mutation.isPending}
            serverError={toggleError}
            onConfirm={handleConfirmToggle}
          />
        </>
      ) : null}
    </div>
  )
}
