import { buildInquiriesCsv } from '@/features/admin-dashboard/auditFormat'
import type {
  AuditAction,
  AuditFilters,
  AuditLogRow,
  DashboardKpis,
  FreeTierHealthStats,
  PartnerSummaryProfile,
} from '@/features/admin-dashboard/types'
import { getSupabaseClient } from '@/lib/supabase'

export const ADMIN_DASHBOARD_KPIS_KEY = ['admin-dashboard-kpis'] as const
export const ADMIN_DASHBOARD_HEALTH_KEY = ['admin-dashboard-health'] as const
export const ADMIN_DASHBOARD_PARTNERS_KEY = ['admin-dashboard-partners'] as const
export const ADMIN_DASHBOARD_AUDIT_KEY = ['admin-dashboard-audit-logs'] as const

const VALID_ACTIONS = new Set<string>([
  'CREATE',
  'UPDATE',
  'DELETE',
  'MEDIA_UPLOAD',
  'MEDIA_DELETE',
  'ADMIN_INVITE',
  'ADMIN_STATUS_CHANGE',
  'INQUIRY_STATUS',
])

function toAuditAction(value: string): AuditAction {
  return VALID_ACTIONS.has(value) ? (value as AuditAction) : 'UPDATE'
}

function getDateRangeStartIso(range: AuditFilters['dateRange']): string | null {
  const now = Date.now()
  if (range === '24h') return new Date(now - 24 * 60 * 60 * 1000).toISOString()
  if (range === '7d') return new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString()
  if (range === '30d') return new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString()
  return null
}

export async function fetchDashboardKpis(): Promise<DashboardKpis> {
  const supabase = getSupabaseClient()
  const sevenDaysAgoIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()

  const [activeRes, newInqRes, visitsRes, actionsRes, staleRes] = await Promise.all([
    supabase
      .from('properties')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'available'),
    supabase
      .from('inquiries')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'new'),
    supabase
      .from('inquiries')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'visit_scheduled'),
    supabase
      .from('admin_audit_logs')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', sevenDaysAgoIso),
    supabase
      .from('properties')
      .select('id', { count: 'exact', head: true })
      .eq('is_stale_flagged', true),
  ])

  if (activeRes.error) throw new Error(activeRes.error.message)
  if (newInqRes.error) throw new Error(newInqRes.error.message)
  if (visitsRes.error) throw new Error(visitsRes.error.message)
  if (actionsRes.error) throw new Error(actionsRes.error.message)
  if (staleRes.error) throw new Error(staleRes.error.message)

  return {
    activeListings: activeRes.count ?? 0,
    newInquiries: newInqRes.count ?? 0,
    scheduledVisits: visitsRes.count ?? 0,
    actionsLast7Days: actionsRes.count ?? 0,
    staleListingsCount: staleRes.count ?? 0,
  }
}

export async function fetchPartnerProfilesForDashboard(): Promise<PartnerSummaryProfile[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('admin_profiles')
    .select('id, user_id, full_name, email, role, is_active')
    .order('created_at', { ascending: true })

  if (error) throw new Error(error.message)
  return data
}

export async function fetchRecentAuditLogsForBreakdown(): Promise<AuditLogRow[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('admin_audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(500)

  if (error) throw new Error(error.message)
  return data.map((row) => ({ ...row, action: toAuditAction(row.action) }))
}

export async function fetchAuditLogsPage(
  filters: AuditFilters,
  limit: number,
): Promise<{ rows: AuditLogRow[]; hasMore: boolean }> {
  const supabase = getSupabaseClient()
  let query = supabase
    .from('admin_audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit + 1)

  if (filters.actorEmail !== 'all') {
    query = query.eq('actor_email', filters.actorEmail)
  }
  if (filters.action !== 'all') {
    query = query.eq('action', filters.action)
  }
  if (filters.entityType !== 'all') {
    query = query.eq('entity_type', filters.entityType)
  }

  const startIso = getDateRangeStartIso(filters.dateRange)
  if (startIso) {
    query = query.gte('created_at', startIso)
  }

  const { data, error } = await query
  if (error) throw new Error(error.message)

  const hasMore = data.length > limit
  const sliced = hasMore ? data.slice(0, limit) : data

  return {
    rows: sliced.map((row) => ({ ...row, action: toAuditAction(row.action) })),
    hasMore,
  }
}

export async function fetchFreeTierHealth(): Promise<FreeTierHealthStats> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('get_free_tier_health')
  if (error) throw new Error(error.message)

  const row = data[0]
  if (!row) {
    throw new Error('Health monitor returned no metrics.')
  }

  return {
    propertiesCount: row.properties_count,
    propertyMediaCount: row.property_media_count,
    inquiriesCount: row.inquiries_count,
    propertyAlertsCount: row.property_alerts_count,
    adminProfilesCount: row.admin_profiles_count,
    adminAuditLogsCount: row.admin_audit_logs_count,
    dbSizeBytes: row.db_size_bytes,
  }
}

export async function buildFullBackupJson(): Promise<string> {
  const supabase = getSupabaseClient()
  const [properties, media, inquiries, alerts, admins, auditLogs] = await Promise.all([
    supabase.from('properties').select('*').order('created_at', { ascending: false }),
    supabase.from('property_media').select('*').order('created_at', { ascending: false }),
    supabase.from('inquiries').select('*').order('created_at', { ascending: false }),
    supabase.from('property_alerts').select('*').order('created_at', { ascending: false }),
    supabase
      .from('admin_profiles')
      .select('id, user_id, full_name, email, phones, role, is_active, created_at, updated_at')
      .order('created_at', { ascending: true }),
    supabase.from('admin_audit_logs').select('*').order('created_at', { ascending: false }),
  ])

  if (properties.error) throw new Error(properties.error.message)
  if (media.error) throw new Error(media.error.message)
  if (inquiries.error) throw new Error(inquiries.error.message)
  if (alerts.error) throw new Error(alerts.error.message)
  if (admins.error) throw new Error(admins.error.message)
  if (auditLogs.error) throw new Error(auditLogs.error.message)

  const snapshot = {
    exported_at: new Date().toISOString(),
    source: 'Shraddha Associates Partner Portal',
    tables: {
      properties: properties.data,
      property_media: media.data,
      inquiries: inquiries.data,
      property_alerts: alerts.data,
      admin_profiles: admins.data,
      admin_audit_logs: auditLogs.data,
    },
  }

  return JSON.stringify(snapshot, null, 2)
}

export async function exportInquiriesCsvContent(): Promise<string> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('inquiries')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw new Error(error.message)
  return buildInquiriesCsv(data)
}

export function triggerBrowserDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 1000)
}
