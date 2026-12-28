import { useQuery } from '@tanstack/react-query'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarCheck,
  Clock,
  Inbox,
  RefreshCw,
  Users,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select } from '@/components/ui/select'
import { useAuth } from '@/features/admin-auth/auth-context'
import {
  ADMIN_DASHBOARD_AUDIT_KEY,
  ADMIN_DASHBOARD_HEALTH_KEY,
  ADMIN_DASHBOARD_KPIS_KEY,
  ADMIN_DASHBOARD_PARTNERS_KEY,
  fetchAuditLogsPage,
  fetchDashboardKpis,
  fetchFreeTierHealth,
  fetchPartnerProfilesForDashboard,
  fetchRecentAuditLogsForBreakdown,
} from '@/features/admin-dashboard/api'
import { AuditDiffDrawer } from '@/features/admin-dashboard/AuditDiffDrawer'
import {
  computePartnerBreakdown,
  formatAuditSummary,
  formatExactTimestamp,
  formatRelativeTime,
} from '@/features/admin-dashboard/auditFormat'
import { FreeTierHealthCard } from '@/features/admin-dashboard/FreeTierHealthCard'
import {
  AUDIT_ACTION_LABELS,
  AUDIT_ACTION_OPTIONS,
  AUDIT_DATE_RANGE_OPTIONS,
  AUDIT_ENTITY_LABELS,
  AUDIT_ENTITY_OPTIONS,
  type AuditAction,
  type AuditDateRange,
  type AuditEntityType,
  type AuditFilters,
  type AuditLogRow,
} from '@/features/admin-dashboard/types'
import { useAuditLogsRealtime } from '@/features/admin-dashboard/useAuditLogsRealtime'

const AUDIT_PAGE_SIZE = 25

function actionBadgeVariant(action: AuditAction): 'accent' | 'gold' | 'outline' | 'default' {
  switch (action) {
    case 'CREATE':
    case 'MEDIA_UPLOAD':
    case 'ADMIN_INVITE':
      return 'accent'
    case 'INQUIRY_STATUS':
    case 'ADMIN_STATUS_CHANGE':
      return 'gold'
    case 'DELETE':
    case 'MEDIA_DELETE':
      return 'default'
    default:
      return 'outline'
  }
}

export function MasterDashboardPage() {
  const { status, profile } = useAuth()
  const isAuthenticated = status === 'authenticated'
  useAuditLogsRealtime(isAuthenticated)

  const [filters, setFilters] = useState<AuditFilters>({
    actorEmail: 'all',
    action: 'all',
    entityType: 'all',
    dateRange: 'all',
  })
  const [limit, setLimit] = useState(AUDIT_PAGE_SIZE)
  const [selectedLog, setSelectedLog] = useState<AuditLogRow | null>(null)

  const kpisQuery = useQuery({
    queryKey: ADMIN_DASHBOARD_KPIS_KEY,
    queryFn: fetchDashboardKpis,
    enabled: isAuthenticated,
    staleTime: 30_000,
  })

  const healthQuery = useQuery({
    queryKey: ADMIN_DASHBOARD_HEALTH_KEY,
    queryFn: fetchFreeTierHealth,
    enabled: isAuthenticated,
    staleTime: 60_000,
  })

  const partnersQuery = useQuery({
    queryKey: ADMIN_DASHBOARD_PARTNERS_KEY,
    queryFn: fetchPartnerProfilesForDashboard,
    enabled: isAuthenticated,
    staleTime: 60_000,
  })

  const breakdownLogsQuery = useQuery({
    queryKey: [...ADMIN_DASHBOARD_AUDIT_KEY, 'breakdown'] as const,
    queryFn: fetchRecentAuditLogsForBreakdown,
    enabled: isAuthenticated,
    staleTime: 30_000,
  })

  const auditFeedQuery = useQuery({
    queryKey: [...ADMIN_DASHBOARD_AUDIT_KEY, filters, limit] as const,
    queryFn: () => fetchAuditLogsPage(filters, limit),
    enabled: isAuthenticated,
  })

  const partnerBreakdown = useMemo(
    () => computePartnerBreakdown(partnersQuery.data ?? [], breakdownLogsQuery.data ?? []),
    [partnersQuery.data, breakdownLogsQuery.data],
  )

  const actorFilterOptions = useMemo(() => {
    const map = new Map<string, string>()
    for (const p of partnersQuery.data ?? []) {
      map.set(p.email, p.full_name)
    }
    for (const log of breakdownLogsQuery.data ?? []) {
      if (!map.has(log.actor_email)) {
        map.set(log.actor_email, log.actor_name)
      }
    }
    return Array.from(map.entries()).map(([email, name]) => ({ email, name }))
  }, [partnersQuery.data, breakdownLogsQuery.data])

  const kpis = kpisQuery.data
  const logs = auditFeedQuery.data?.rows ?? []
  const hasMore = auditFeedQuery.data?.hasMore ?? false

  return (
    <div data-testid="admin-route" className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="accent">Master Activity Dashboard</Badge>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Partner Command Center
          </h1>
          <p className="mt-2 text-base text-ink-secondary">
            Live team-wide audit trail, free-tier health telemetry, and one-click backups for{' '}
            <span className="font-semibold text-ink">{profile?.full_name ?? 'all partners'}</span>.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link to="/admin/properties">
              <Building2 className="h-4 w-4" aria-hidden="true" />
              <span>Properties</span>
            </Link>
          </Button>
          <Button asChild variant="primary">
            <Link to="/admin/messages">
              <Inbox className="h-4 w-4" aria-hidden="true" />
              <span>Open Inbox</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Stale-listing alert banner */}
      {kpis && kpis.staleListingsCount > 0 ? (
        <div
          role="status"
          data-testid="stale-listings-banner"
          className="flex flex-col gap-3 rounded-2xl border border-amber-500/40 bg-amber-50 p-4 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between dark:bg-amber-950/35 dark:text-amber-100"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
            <span>
              <strong>{kpis.staleListingsCount}</strong> active{' '}
              {kpis.staleListingsCount === 1 ? 'listing has' : 'listings have'} been untouched for
              over 60 days and flagged for availability verification.
            </span>
          </div>
          <Button asChild variant="outline" size="md">
            <Link to="/admin/properties">Review Listings</Link>
          </Button>
        </div>
      ) : null}

      {/* Top KPI Strip */}
      <section aria-label="Key performance indicators" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: 'Active Listings',
            value: kpis?.activeListings,
            icon: Building2,
            testId: 'kpi-active-listings',
            accent: 'text-accent-text',
          },
          {
            label: 'New Inquiries',
            value: kpis?.newInquiries,
            icon: Inbox,
            testId: 'kpi-new-inquiries',
            accent: 'text-gold-text',
          },
          {
            label: 'Scheduled Site Visits',
            value: kpis?.scheduledVisits,
            icon: CalendarCheck,
            testId: 'kpi-scheduled-visits',
            accent: 'text-accent-text',
          },
          {
            label: 'Actions Logged (7d)',
            value: kpis?.actionsLast7Days,
            icon: Activity,
            testId: 'kpi-actions-7d',
            accent: 'text-gold-text',
          },
        ].map((item) => {
          const Icon = item.icon
          return (
            <Card key={item.testId} data-testid={item.testId}>
              <CardContent className="flex items-center justify-between gap-4 pt-6">
                <div>
                  <p className="text-xs font-semibold tracking-wider text-ink-secondary uppercase">
                    {item.label}
                  </p>
                  {kpisQuery.isLoading ? (
                    <div className="mt-2 h-8 w-16 animate-pulse rounded bg-muted" />
                  ) : (
                    <p className="mt-1 font-display text-3xl font-bold text-ink">
                      {item.value ?? 0}
                    </p>
                  )}
                </div>
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-muted">
                  <Icon className={`h-5 w-5 ${item.accent}`} aria-hidden="true" />
                </span>
              </CardContent>
            </Card>
          )
        })}
      </section>

      {/* Per-Partner Activity Breakdown */}
      <Card data-testid="partner-breakdown-section">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 shrink-0 text-accent-text" aria-hidden="true" />
              <CardTitle>Per-Partner Activity Breakdown</CardTitle>
            </div>
            <span className="text-xs text-ink-muted">Excludes automated System events</span>
          </div>
        </CardHeader>
        <CardContent>
          {partnersQuery.isLoading || breakdownLogsQuery.isLoading ? (
            <div className="grid gap-4 md:grid-cols-3">
              {[1, 2, 3].map((idx) => (
                <div key={idx} className="h-32 animate-pulse rounded-xl bg-muted/70" />
              ))}
            </div>
          ) : partnerBreakdown.length === 0 ? (
            <p className="text-sm text-ink-secondary">No partner accounts found.</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {partnerBreakdown.map((partner) => (
                <div
                  key={partner.userId}
                  data-testid={`partner-card-${partner.email}`}
                  className="min-w-0 space-y-3 rounded-xl border border-border-subtle bg-muted/30 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-base font-bold text-ink">
                        {partner.fullName}
                      </p>
                      <p className="truncate font-mono text-[11px] text-ink-muted">
                        {partner.email}
                      </p>
                    </div>
                    <Badge variant={partner.isActive ? 'accent' : 'outline'} className="shrink-0">
                      {partner.isActive ? `${String(partner.totalActions)} actions` : 'Inactive'}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-3 gap-2 border-t border-border-subtle pt-3 text-center">
                    <div>
                      <p className="text-[11px] text-ink-muted">Listings</p>
                      <p className="font-mono text-sm font-bold text-ink">
                        +{partner.propertiesAdded} / ~{partner.propertiesEdited}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-ink-muted">Media</p>
                      <p className="font-mono text-sm font-bold text-ink">
                        +{partner.photosUploaded} / -{partner.photosRemoved}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-ink-muted">Leads</p>
                      <p className="font-mono text-sm font-bold text-ink">
                        {partner.leadsUpdated}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Free-Tier Health Monitor & One-Click Backup Export */}
      <FreeTierHealthCard
        health={healthQuery.data}
        isLoading={healthQuery.isLoading}
        isError={healthQuery.isError}
        errorMessage={healthQuery.error instanceof Error ? healthQuery.error.message : undefined}
        onRetry={() => {
          void healthQuery.refetch()
        }}
      />

      {/* Live Activity Audit Timeline */}
      <Card data-testid="audit-timeline-card">
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-accent-text" aria-hidden="true" />
              <CardTitle>Live Activity Audit Timeline</CardTitle>
              <Badge variant="gold">Realtime</Badge>
            </div>
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => {
                void auditFeedQuery.refetch()
                void kpisQuery.refetch()
                void breakdownLogsQuery.refetch()
              }}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Refresh</span>
            </Button>
          </div>

          {/* Filters */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select
              aria-label="Filter audit logs by actor"
              value={filters.actorEmail}
              onChange={(e) => {
                setLimit(AUDIT_PAGE_SIZE)
                setFilters((prev) => ({ ...prev, actorEmail: e.target.value }))
              }}
              data-testid="audit-filter-actor"
            >
              <option value="all">All Actors</option>
              {actorFilterOptions.map((actor) => (
                <option key={actor.email} value={actor.email}>
                  {actor.name}
                </option>
              ))}
            </Select>

            <Select
              aria-label="Filter audit logs by action type"
              value={filters.action}
              onChange={(e) => {
                setLimit(AUDIT_PAGE_SIZE)
                setFilters((prev) => ({ ...prev, action: e.target.value as 'all' | AuditAction }))
              }}
              data-testid="audit-filter-action"
            >
              <option value="all">All Actions</option>
              {AUDIT_ACTION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>

            <Select
              aria-label="Filter audit logs by entity type"
              value={filters.entityType}
              onChange={(e) => {
                setLimit(AUDIT_PAGE_SIZE)
                setFilters((prev) => ({
                  ...prev,
                  entityType: e.target.value as 'all' | AuditEntityType,
                }))
              }}
              data-testid="audit-filter-entity"
            >
              <option value="all">All Entities</option>
              {AUDIT_ENTITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>

            <Select
              aria-label="Filter audit logs by date range"
              value={filters.dateRange}
              onChange={(e) => {
                setLimit(AUDIT_PAGE_SIZE)
                setFilters((prev) => ({ ...prev, dateRange: e.target.value as AuditDateRange }))
              }}
              data-testid="audit-filter-date"
            >
              {AUDIT_DATE_RANGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {auditFeedQuery.isLoading ? (
            <div className="space-y-2.5" aria-live="polite">
              {[1, 2, 3, 4].map((idx) => (
                <div key={idx} className="h-18 animate-pulse rounded-xl bg-muted/70" />
              ))}
            </div>
          ) : auditFeedQuery.isError ? (
            <div
              role="alert"
              className="rounded-xl border border-danger/30 bg-danger/5 p-4 text-sm text-danger"
            >
              {auditFeedQuery.error instanceof Error
                ? auditFeedQuery.error.message
                : 'Unable to load audit logs.'}
            </div>
          ) : logs.length === 0 ? (
            <div
              data-testid="audit-timeline-empty"
              className="rounded-xl border border-border-subtle bg-muted/30 p-8 text-center text-sm text-ink-secondary"
            >
              No audit log entries match the current filters.
            </div>
          ) : (
            <>
              <ul className="space-y-2.5" data-testid="audit-timeline-list">
                {logs.map((log) => (
                  <li key={log.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLog(log)
                      }}
                      data-testid={`audit-row-${log.id}`}
                      className="flex min-h-[44px] w-full cursor-pointer flex-col gap-2 rounded-xl border border-border-subtle bg-surface p-4 text-left transition-colors hover:border-border-strong hover:bg-muted/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-solid sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={actionBadgeVariant(log.action)}>
                            {AUDIT_ACTION_LABELS[log.action]}
                          </Badge>
                          <Badge variant="outline">
                            {AUDIT_ENTITY_LABELS[log.entity_type] ?? log.entity_type}
                          </Badge>
                          <Badge variant="default" className="max-w-full truncate">
                            {log.actor_name}
                          </Badge>
                        </div>
                        <p className="break-words [overflow-wrap:anywhere] text-sm font-semibold text-ink">
                          {formatAuditSummary(log)}
                        </p>
                      </div>

                      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted sm:shrink-0 sm:flex-col sm:items-end">
                        <span className="inline-flex items-center gap-1 font-medium text-ink-secondary">
                          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {formatRelativeTime(log.created_at)}
                        </span>
                        <span className="font-mono text-[11px]">
                          {formatExactTimestamp(log.created_at)}
                        </span>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>

              {hasMore ? (
                <div className="flex justify-center pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setLimit((prev) => prev + AUDIT_PAGE_SIZE)
                    }}
                    data-testid="audit-load-more-button"
                  >
                    Load More Activity
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>

      <AuditDiffDrawer
        log={selectedLog}
        open={Boolean(selectedLog)}
        onOpenChange={(open) => {
          if (!open) setSelectedLog(null)
        }}
      />
    </div>
  )
}
