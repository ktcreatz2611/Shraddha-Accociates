import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  Building2,
  Image as ImageIcon,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { useAuth } from '@/features/admin-auth/auth-context'
import {
  ACTIVE_PARTNERS_QUERY_KEY,
  ADMIN_PROPERTIES_QUERY_KEY,
  deletePropertyWithMedia,
  fetchActivePartners,
  fetchProperties,
  invokeMatchPropertyAlerts,
  updatePropertyStatus,
  verifyPropertyAvailability,
} from '@/features/admin-properties/api'
import { ConfirmDeleteDialog } from '@/features/admin-properties/ConfirmDeleteDialog'
import { formatInrPrice } from '@/features/admin-properties/schemas'
import {
  CATEGORY_LABELS,
  type PropertyCategory,
  type PropertyListItem,
  type PropertyStatus,
  STATUS_LABELS,
  TRANSACTION_LABELS,
  type TransactionType,
} from '@/features/admin-properties/types'

function statusBadgeVariant(status: PropertyStatus): 'default' | 'accent' | 'gold' | 'outline' {
  switch (status) {
    case 'available':
      return 'accent'
    case 'reserved':
      return 'gold'
    case 'sold':
    case 'rented':
      return 'default'
    case 'draft':
    default:
      return 'outline'
  }
}

export function AdminPropertiesListPage() {
  const { profile } = useAuth()
  const queryClient = useQueryClient()

  const [searchTerm, setSearchTerm] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<'all' | PropertyCategory>('all')
  const [transactionFilter, setTransactionFilter] = useState<'all' | TransactionType>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | PropertyStatus>('all')
  const [partnerFilter, setPartnerFilter] = useState('all')

  const [feedback, setFeedback] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<PropertyListItem | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const propertiesQuery = useQuery({
    queryKey: ADMIN_PROPERTIES_QUERY_KEY,
    queryFn: fetchProperties,
  })

  const partnersQuery = useQuery({
    queryKey: ACTIVE_PARTNERS_QUERY_KEY,
    queryFn: fetchActivePartners,
  })

  const partnerNameMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const p of partnersQuery.data ?? []) {
      map.set(p.id, p.full_name)
    }
    return map
  }, [partnersQuery.data])

  const filteredProperties = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    return (propertiesQuery.data ?? []).filter((prop) => {
      if (categoryFilter !== 'all' && prop.category !== categoryFilter) return false
      if (transactionFilter !== 'all' && prop.transaction_type !== transactionFilter) return false
      if (statusFilter !== 'all' && prop.status !== statusFilter) return false
      if (partnerFilter !== 'all' && prop.assigned_partner_id !== partnerFilter) return false
      if (term.length > 0) {
        const haystack = `${prop.title} ${prop.sector_location} ${prop.slug}`.toLowerCase()
        if (!haystack.includes(term)) return false
      }
      return true
    })
  }, [
    propertiesQuery.data,
    searchTerm,
    categoryFilter,
    transactionFilter,
    statusFilter,
    partnerFilter,
  ])

  const statusMutation = useMutation({
    mutationFn: async ({
      id,
      status,
      previousStatus,
    }: {
      id: string
      status: PropertyStatus
      previousStatus: PropertyStatus
    }) => {
      const updated = await updatePropertyStatus(id, status, profile?.id ?? null)
      return { updated, becameAvailable: previousStatus !== 'available' && status === 'available' }
    },
    onSuccess: ({ updated, becameAvailable }) => {
      setFeedback(`Updated status of "${updated.title}" to ${STATUS_LABELS[updated.status]}.`)
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROPERTIES_QUERY_KEY })
      if (becameAvailable) {
        void invokeMatchPropertyAlerts(updated.id)
      }
    },
    onError: (err: Error) => {
      setFeedback(err.message)
    },
  })

  const verifyMutation = useMutation({
    mutationFn: async (propertyId: string) =>
      verifyPropertyAvailability(propertyId, profile?.id ?? null),
    onSuccess: (updated) => {
      setFeedback(`Verified availability for "${updated.title}".`)
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROPERTIES_QUERY_KEY })
    },
    onError: (err: Error) => {
      setFeedback(err.message)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (propertyId: string) => deletePropertyWithMedia(propertyId),
    onSuccess: () => {
      const removedTitle = deleteTarget?.title ?? 'Property'
      setDeleteTarget(null)
      setDeleteError(null)
      setFeedback(`Deleted "${removedTitle}" and cleaned up managed Cloudinary media.`)
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROPERTIES_QUERY_KEY })
    },
    onError: (err: Error) => {
      setDeleteError(err.message)
    },
  })

  return (
    <div data-testid="admin-properties-route" className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="accent">Property Catalog</Badge>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Properties
          </h1>
          <p className="mt-2 text-base text-ink-secondary">
            Manage Residential, Commercial, and Industrial listings, 3D floor-plate settings, and
            watermarked Cloudinary media.
          </p>
        </div>

        <Button asChild variant="primary" data-testid="new-property-button">
          <Link to="/admin/properties/new">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Property</span>
          </Link>
        </Button>
      </div>

      {feedback ? (
        <div
          role="status"
          data-testid="properties-feedback"
          className="flex items-center justify-between gap-3 rounded-xl border border-accent-solid/30 bg-[var(--accent-tint)] px-4 py-3 text-sm font-medium text-accent-text"
        >
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => {
              setFeedback(null)
            }}
            className="cursor-pointer text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Search & Filters */}
      <Card>
        <CardContent className="grid gap-3 pt-6 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative sm:col-span-2 lg:col-span-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value)
              }}
              placeholder="Search title or sector…"
              aria-label="Search properties by title or sector"
              className="pl-10"
              data-testid="properties-search-input"
            />
          </div>

          <Select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value as 'all' | PropertyCategory)
            }}
            data-testid="filter-category"
          >
            <option value="all">All Categories</option>
            {(Object.entries(CATEGORY_LABELS) as [PropertyCategory, string][]).map(
              ([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ),
            )}
          </Select>

          <Select
            aria-label="Filter by transaction type"
            value={transactionFilter}
            onChange={(e) => {
              setTransactionFilter(e.target.value as 'all' | TransactionType)
            }}
            data-testid="filter-transaction"
          >
            <option value="all">All Transactions</option>
            {(Object.entries(TRANSACTION_LABELS) as [TransactionType, string][]).map(
              ([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ),
            )}
          </Select>

          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | PropertyStatus)
            }}
            data-testid="filter-status"
          >
            <option value="all">All Statuses</option>
            {(Object.entries(STATUS_LABELS) as [PropertyStatus, string][]).map(
              ([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ),
            )}
          </Select>

          <Select
            aria-label="Filter by assigned partner"
            value={partnerFilter}
            onChange={(e) => {
              setPartnerFilter(e.target.value)
            }}
            data-testid="filter-partner"
          >
            <option value="all">All Partners</option>
            {(partnersQuery.data ?? []).map((partner) => (
              <option key={partner.id} value={partner.id}>
                {partner.full_name}
              </option>
            ))}
          </Select>
        </CardContent>
      </Card>

      {/* States */}
      {propertiesQuery.isLoading ? (
        <div
          data-testid="properties-loading"
          className="grid gap-4 md:grid-cols-2"
          aria-live="polite"
        >
          {[1, 2, 3, 4].map((skeleton) => (
            <div
              key={skeleton}
              className="h-44 animate-pulse rounded-2xl border border-border-subtle bg-muted/60"
            />
          ))}
        </div>
      ) : propertiesQuery.isError ? (
        <Card role="alert" data-testid="properties-error">
          <CardContent className="flex flex-col items-start gap-3 py-8">
            <div className="flex items-center gap-2 text-red-700 dark:text-red-300">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
              <h2 className="font-semibold">Could not load properties</h2>
            </div>
            <p className="text-sm text-ink-secondary">{propertiesQuery.error.message}</p>
            <Button
              variant="outline"
              onClick={() => {
                void propertiesQuery.refetch()
              }}
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : filteredProperties.length === 0 ? (
        <Card data-testid="properties-empty">
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-ink-muted">
              <Building2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-xl font-semibold text-ink">
              No properties match your filters
            </h2>
            <p className="mt-2 max-w-md text-sm text-ink-secondary">
              {(propertiesQuery.data ?? []).length === 0
                ? 'Create your first Greater Noida listing to configure its 3D floor plate and upload watermarked photos.'
                : 'Try adjusting your search query or clearing one of the active filters.'}
            </p>
            {(propertiesQuery.data ?? []).length === 0 ? (
              <Button asChild variant="primary" className="mt-5">
                <Link to="/admin/properties/new">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add First Property</span>
                </Link>
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2" data-testid="properties-list">
          {filteredProperties.map((property) => {
            const partnerName = property.assigned_partner_id
              ? partnerNameMap.get(property.assigned_partner_id) ?? 'Assigned'
              : 'Unassigned'

            return (
              <Card
                key={property.id}
                data-testid={`property-card-${property.slug}`}
                className="overflow-hidden"
              >
                <div className="flex h-full flex-col sm:flex-row">
                  {/* Cover Thumbnail or Architectural Placeholder */}
                  <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-muted sm:aspect-auto sm:min-h-[11rem] sm:w-44">
                    {property.cover_url ? (
                      <img
                        src={property.cover_url}
                        alt={property.cover_caption ?? property.title}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-navy via-slate-brand to-navy p-4 text-alabaster/80">
                        <Building2 className="h-8 w-8 text-copper" aria-hidden="true" />
                        <span className="mt-2 text-[11px] font-semibold tracking-wider uppercase">
                          No Cover Photo
                        </span>
                      </div>
                    )}
                    <div className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full bg-navy/85 px-2.5 py-1 text-xs font-semibold text-alabaster backdrop-blur-xs">
                      <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{property.media_count}</span>
                    </div>
                  </div>

                  {/* Card Details */}
                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-4 p-5">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={statusBadgeVariant(property.status)}>
                          {STATUS_LABELS[property.status]}
                        </Badge>
                        <Badge variant="outline">{CATEGORY_LABELS[property.category]}</Badge>
                        <Badge variant="outline">
                          {TRANSACTION_LABELS[property.transaction_type]}
                        </Badge>
                        {property.is_stale_flagged ? (
                          <button
                            type="button"
                            disabled={verifyMutation.isPending}
                            onClick={() => {
                              verifyMutation.mutate(property.id)
                            }}
                            data-testid={`verify-availability-${property.slug}`}
                            className="inline-flex min-h-[28px] cursor-pointer items-center rounded-full border border-amber-500/50 bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-950 transition-colors hover:bg-amber-200 dark:bg-amber-950/60 dark:text-amber-100 dark:hover:bg-amber-900/70"
                          >
                            Verify Availability
                          </button>
                        ) : null}
                      </div>

                      <h2 className="truncate font-display text-lg font-semibold text-ink">
                        {property.title}
                      </h2>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span className="font-bold text-accent-text">
                          {formatInrPrice(property.price_inr, property.transaction_type)}
                        </span>
                        <span className="text-ink-muted">{property.sector_location}</span>
                      </div>

                      <p className="text-xs text-ink-muted">
                        Partner: <span className="font-medium text-ink-secondary">{partnerName}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
                      <Select
                        aria-label={`Quick status for ${property.title}`}
                        value={property.status}
                        disabled={statusMutation.isPending}
                        onChange={(e) => {
                          statusMutation.mutate({
                            id: property.id,
                            status: e.target.value as PropertyStatus,
                            previousStatus: property.status,
                          })
                        }}
                        className="min-h-[44px] w-auto min-w-[125px] flex-1 py-2 text-xs font-semibold"
                        data-testid={`quick-status-${property.slug}`}
                      >
                        {(Object.entries(STATUS_LABELS) as [PropertyStatus, string][]).map(
                          ([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ),
                        )}
                      </Select>

                      <Button
                        asChild
                        variant="outline"
                        size="md"
                        data-testid={`edit-property-${property.slug}`}
                      >
                        <Link to={`/admin/properties/${property.id}/edit`}>
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                          <span>Edit</span>
                        </Link>
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label={`Delete ${property.title}`}
                        className="border-red-300 text-red-700 hover:bg-red-50 dark:border-red-500/40 dark:text-red-300 dark:hover:bg-red-950/40"
                        onClick={() => {
                          setDeleteError(null)
                          setDeleteTarget(property)
                        }}
                        data-testid={`delete-property-${property.slug}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null)
            setDeleteError(null)
          }
        }}
        title="Delete Property Listing"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.title}" and remove any managed Cloudinary photos attached to it?`
            : 'Delete this property?'
        }
        confirmLabel="Delete Property"
        isDeleting={deleteMutation.isPending}
        errorMessage={deleteError}
        testId="confirm-delete-property-dialog"
        onConfirm={() => {
          if (deleteTarget) {
            deleteMutation.mutate(deleteTarget.id)
          }
        }}
      />
    </div>
  )
}
