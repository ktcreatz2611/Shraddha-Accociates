import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  CalendarCheck,
  Inbox,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Search,
  UserCheck,
} from 'lucide-react'
import { useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { useAuth } from '@/features/admin-auth/auth-context'
import {
  ADMIN_INQUIRIES_QUERY_KEY,
  ADMIN_NEW_INQUIRY_COUNT_KEY,
  fetchAdminInquiries,
  fetchInboxPartners,
  INBOX_PARTNERS_QUERY_KEY,
  updateAdminInquiry,
} from '@/features/admin-messages/api'
import { InquiryDetailDrawer } from '@/features/admin-messages/InquiryDetailDrawer'
import type { AdminInquiryRow, UpdateInquiryInput } from '@/features/admin-messages/types'
import { filterInquiries, type InboxFilterState } from '@/features/inquiries/schemas'
import {
  INQUIRY_STATUS_LABELS,
  INQUIRY_TYPE_LABELS,
  type InquiryStatus,
  type InquiryType,
} from '@/features/inquiries/types'

const INITIAL_FILTERS: InboxFilterState = {
  status: 'all',
  type: 'all',
  assignment: 'all',
  search: '',
}

function formatShortDateTime(iso: string | null): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function getStatusVariant(status: InquiryStatus): 'accent' | 'gold' | 'default' | 'outline' {
  switch (status) {
    case 'new':
      return 'accent'
    case 'visit_scheduled':
      return 'gold'
    case 'contacted':
      return 'default'
    case 'closed':
      return 'outline'
  }
}

/**
 * Realtime unified partner inbox (`/admin/messages`) accessible to all active admins.
 */
export function AdminMessagesPage() {
  const { profile } = useAuth()
  const queryClient = useQueryClient()

  const [filters, setFilters] = useState<InboxFilterState>(INITIAL_FILTERS)
  const [selectedInquiryId, setSelectedInquiryId] = useState<string | null>(null)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const {
    data: inquiries = [],
    isPending,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ADMIN_INQUIRIES_QUERY_KEY,
    queryFn: fetchAdminInquiries,
  })

  const { data: partners = [] } = useQuery({
    queryKey: INBOX_PARTNERS_QUERY_KEY,
    queryFn: fetchInboxPartners,
    staleTime: 60_000,
  })

  const updateMutation = useMutation({
    mutationFn: updateAdminInquiry,
    onSuccess: async () => {
      setSaveError(null)
      setSaveSuccess(true)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ADMIN_INQUIRIES_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ADMIN_NEW_INQUIRY_COUNT_KEY }),
      ])
    },
    onError: (err: unknown) => {
      setSaveSuccess(false)
      setSaveError(err instanceof Error ? err.message : 'Unable to save inquiry changes.')
    },
  })

  const filteredInquiries = useMemo(
    () => filterInquiries(inquiries, filters, profile?.id ?? null),
    [inquiries, filters, profile?.id],
  )

  const selectedInquiry: AdminInquiryRow | null = useMemo(
    () => inquiries.find((item) => item.id === selectedInquiryId) ?? null,
    [inquiries, selectedInquiryId],
  )

  const hasActiveFilters =
    filters.status !== 'all' ||
    filters.type !== 'all' ||
    filters.assignment !== 'all' ||
    filters.search.trim().length > 0

  const newCount = useMemo(
    () => inquiries.filter((i) => i.status === 'new').length,
    [inquiries],
  )
  const visitCount = useMemo(
    () => inquiries.filter((i) => i.status === 'visit_scheduled').length,
    [inquiries],
  )

  function openInquiry(inquiry: AdminInquiryRow) {
    setSelectedInquiryId(inquiry.id)
    setSaveSuccess(false)
    setSaveError(null)
  }

  async function handleSave(input: UpdateInquiryInput) {
    setSaveSuccess(false)
    setSaveError(null)
    await updateMutation.mutateAsync(input)
  }

  return (
    <div data-testid="admin-messages-route" className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl font-bold tracking-tight text-ink">
              Messages &amp; Visits
            </h1>
            {newCount > 0 ? (
              <Badge variant="accent" data-testid="inbox-new-count-pill">
                {String(newCount)} New
              </Badge>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-ink-secondary">
            Live partner inbox synced in real time. Every update is logged to the immutable audit
            trail.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-xs font-medium text-ink-secondary">
            Visits Scheduled:{' '}
            <strong className="text-ink">{String(visitCount)}</strong>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              void refetch()
            }}
            data-testid="inbox-refresh-button"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Filters Card */}
      <Card>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-12">
          <div className="space-y-1.5 lg:col-span-4">
            <Label htmlFor="inbox-search">Search Leads</Label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <Input
                id="inbox-search"
                type="search"
                placeholder="Name, phone, property, or message…"
                className="pl-10"
                value={filters.search}
                onChange={(e) => {
                  setFilters((prev) => ({ ...prev, search: e.target.value }))
                }}
                data-testid="inbox-search-input"
              />
            </div>
          </div>

          <div className="space-y-1.5 lg:col-span-2">
            <Label htmlFor="inbox-status-filter">Status</Label>
            <Select
              id="inbox-status-filter"
              value={filters.status}
              onChange={(e) => {
                setFilters((prev) => ({
                  ...prev,
                  status: e.target.value as 'all' | InquiryStatus,
                }))
              }}
              data-testid="inbox-status-filter"
            >
              <option value="all">All Statuses</option>
              <option value="new">New</option>
              <option value="contacted">Contacted</option>
              <option value="visit_scheduled">Visit Scheduled</option>
              <option value="closed">Closed</option>
            </Select>
          </div>

          <div className="space-y-1.5 lg:col-span-2">
            <Label htmlFor="inbox-type-filter">Type</Label>
            <Select
              id="inbox-type-filter"
              value={filters.type}
              onChange={(e) => {
                setFilters((prev) => ({
                  ...prev,
                  type: e.target.value as 'all' | InquiryType,
                }))
              }}
              data-testid="inbox-type-filter"
            >
              <option value="all">All Types</option>
              <option value="callback">Callback</option>
              <option value="site_visit">Site Visit</option>
              <option value="brochure">Brochure</option>
              <option value="general">General</option>
            </Select>
          </div>

          <div className="space-y-1.5 lg:col-span-3">
            <Label htmlFor="inbox-assignment-filter">Assignment</Label>
            <Select
              id="inbox-assignment-filter"
              value={filters.assignment}
              onChange={(e) => {
                setFilters((prev) => ({ ...prev, assignment: e.target.value }))
              }}
              data-testid="inbox-assignment-filter"
            >
              <option value="all">All Partners</option>
              <option value="mine">Assigned to Me</option>
              {partners.map((partner) => (
                <option key={partner.id} value={partner.id}>
                  {partner.full_name}
                  {!partner.is_active ? ' (Inactive)' : ''}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex items-end lg:col-span-1">
            <Button
              type="button"
              variant="outline"
              disabled={!hasActiveFilters}
              onClick={() => {
                setFilters(INITIAL_FILTERS)
              }}
              aria-label="Reset inbox filters"
              className="w-full"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Content States */}
      {isPending ? (
        <div role="status" aria-live="polite" className="space-y-3">
          <span className="sr-only">Loading inquiries…</span>
          {[1, 2, 3].map((row) => (
            <div key={row} className="h-28 w-full animate-pulse rounded-2xl bg-muted/70" />
          ))}
        </div>
      ) : isError ? (
        <Card className="border-danger/40">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <AlertCircle className="h-8 w-8 text-danger" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-ink">
              Unable to load inquiries
            </h2>
            <p className="max-w-md text-sm text-ink-secondary">
              {error instanceof Error ? error.message : 'Please try refreshing the inbox.'}
            </p>
            <Button
              type="button"
              onClick={() => {
                void refetch()
              }}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </CardContent>
        </Card>
      ) : filteredInquiries.length === 0 ? (
        <Card data-testid="inbox-empty-state">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-ink-secondary">
              <Inbox className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="font-display text-lg font-semibold text-ink">
              {hasActiveFilters ? 'No inquiries match these filters' : 'Inbox is clear'}
            </h2>
            <p className="max-w-md text-sm text-ink-secondary">
              {hasActiveFilters
                ? 'Try clearing or widening your status, type, partner, or search filter.'
                : 'New public callbacks, site-visit bookings, and inquiries will appear here automatically in real time.'}
            </p>
            {hasActiveFilters ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setFilters(INITIAL_FILTERS)
                }}
              >
                Reset Filters
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <ul className="space-y-3" data-testid="inbox-list">
          {filteredInquiries.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  openInquiry(item)
                }}
                data-testid={`inquiry-row-${item.id}`}
                className="w-full cursor-pointer rounded-2xl border border-border-subtle bg-surface p-4 text-left transition-colors hover:border-border-strong hover:bg-muted/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] sm:p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base font-semibold text-ink">
                        {item.client_name}
                      </span>
                      <Badge variant={getStatusVariant(item.status)}>
                        {INQUIRY_STATUS_LABELS[item.status]}
                      </Badge>
                      <Badge variant="outline">{INQUIRY_TYPE_LABELS[item.inquiry_type]}</Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
                      <span className="font-mono font-semibold text-ink">{item.client_phone}</span>
                      <span className="inline-flex items-center gap-1">
                        <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{item.assigned_partner_name ?? 'Unassigned'}</span>
                      </span>
                      {item.property_title ? (
                        <span className="truncate font-medium text-accent-text">
                          {item.property_title}
                        </span>
                      ) : (
                        <span>General Advisory</span>
                      )}
                    </div>

                    {item.preferred_visit_at ? (
                      <p className="inline-flex items-center gap-1.5 text-xs font-medium text-gold-text">
                        <CalendarCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Visit: {formatShortDateTime(item.preferred_visit_at)}</span>
                      </p>
                    ) : null}

                    {item.message ? (
                      <p className="line-clamp-2 inline-flex items-start gap-1.5 text-xs text-ink-secondary">
                        <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{item.message}</span>
                      </p>
                    ) : null}
                  </div>

                  <div className="shrink-0 text-xs text-ink-secondary sm:text-right">
                    <p>{formatShortDateTime(item.created_at)}</p>
                    <p className="mt-1 font-semibold text-accent-text">Open details →</p>
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      <InquiryDetailDrawer
        inquiry={selectedInquiry}
        partners={partners}
        actorName={profile?.full_name ?? 'Shraddha Associates'}
        isSaving={updateMutation.isPending}
        saveError={saveError}
        saveSuccess={saveSuccess}
        onClose={() => {
          setSelectedInquiryId(null)
          setSaveSuccess(false)
          setSaveError(null)
        }}
        onSave={handleSave}
      />
    </div>
  )
}
