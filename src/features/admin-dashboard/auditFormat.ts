import type {
  AuditLogRow,
  DiffEntry,
  ParsedAuditDiff,
  PartnerActivityMetrics,
  PartnerSummaryProfile,
} from '@/features/admin-dashboard/types'
import type { Database } from '@/types/database'

const SYSTEM_ACTOR_EMAIL = 'system@shraddha.local'

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string')
}

function getDiffRecords(diff: unknown): {
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  changedFields: string[]
} {
  if (!isPlainObject(diff)) {
    return { before: null, after: null, changedFields: [] }
  }
  const before = isPlainObject(diff.before) ? diff.before : null
  const after = isPlainObject(diff.after) ? diff.after : null
  const changedFields = asStringArray(diff.changed_fields)
  return { before, after, changedFields }
}

function areValuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (a === null || a === undefined || b === null || b === undefined) return false
  try {
    return JSON.stringify(a) === JSON.stringify(b)
  } catch {
    return false
  }
}

/**
 * Extracts structured Before/After entries from `admin_audit_logs.diff`.
 * Always orders changed fields first so the inspector immediately surfaces what changed.
 */
export function parseAuditDiff(diff: unknown): ParsedAuditDiff {
  const { before, after, changedFields } = getDiffRecords(diff)

  if (!before && after) {
    const keys = Object.keys(after).sort()
    const entries: DiffEntry[] = keys.map((field) => ({
      field,
      before: undefined,
      after: after[field],
      changed: true,
    }))
    return { mode: 'create', entries, changedCount: entries.length }
  }

  if (before && !after) {
    const keys = Object.keys(before).sort()
    const entries: DiffEntry[] = keys.map((field) => ({
      field,
      before: before[field],
      after: undefined,
      changed: true,
    }))
    return { mode: 'delete', entries, changedCount: entries.length }
  }

  if (before && after) {
    const changedSet = new Set(changedFields)
    const keys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)])).sort()
    const entries: DiffEntry[] = keys.map((field) => {
      const bVal = before[field]
      const aVal = after[field]
      const isChanged = changedSet.size > 0 ? changedSet.has(field) : !areValuesEqual(bVal, aVal)
      return {
        field,
        before: bVal,
        after: aVal,
        changed: isChanged,
      }
    })
    entries.sort((x, y) => {
      if (x.changed !== y.changed) return x.changed ? -1 : 1
      return x.field.localeCompare(y.field)
    })
    const changedCount = entries.filter((e) => e.changed).length
    return { mode: 'update', entries, changedCount }
  }

  return { mode: 'unknown', entries: [], changedCount: 0 }
}

/**
 * Produces a concise, human-readable activity sentence across all 8 audit actions.
 */
export function formatAuditSummary(log: AuditLogRow): string {
  const actor = log.actor_name.trim() || 'System'
  const label = log.entity_label.trim() || log.entity_type
  const { before, after, changedFields } = getDiffRecords(log.diff)

  switch (log.action) {
    case 'CREATE':
      if (log.entity_type === 'properties') {
        return `${actor} added property "${label}"`
      }
      return `${actor} created ${log.entity_type} record "${label}"`

    case 'UPDATE': {
      if (log.entity_type === 'properties') {
        if (changedFields.includes('price_inr')) {
          return `${actor} updated price on "${label}"`
        }
        if (changedFields.includes('status') && typeof after?.status === 'string') {
          return `${actor} changed status of "${label}" to ${after.status}`
        }
        if (changedFields.includes('is_stale_flagged') && after?.is_stale_flagged === true) {
          return `${actor} flagged "${label}" as stale (>60 days)`
        }
        return `${actor} edited property "${label}"`
      }
      if (log.entity_type === 'property_media') {
        return `${actor} updated media details on "${label}"`
      }
      if (log.entity_type === 'admin_profiles') {
        return `${actor} updated partner profile for "${label}"`
      }
      return `${actor} updated ${log.entity_type} "${label}"`
    }

    case 'DELETE':
      if (log.entity_type === 'properties') {
        return `${actor} deleted property "${label}"`
      }
      if (log.entity_type === 'inquiries') {
        return `${actor} deleted inquiry from "${label}"`
      }
      return `${actor} deleted ${log.entity_type} "${label}"`

    case 'MEDIA_UPLOAD': {
      const mediaType = typeof after?.media_type === 'string' ? after.media_type : 'photo'
      const readableType =
        mediaType === 'floor_plan'
          ? 'floor plan'
          : mediaType === 'panorama_360'
            ? '360° panorama'
            : 'photo'
      return `${actor} uploaded ${readableType} "${label}"`
    }

    case 'MEDIA_DELETE': {
      const mediaType = typeof before?.media_type === 'string' ? before.media_type : 'photo'
      const readableType =
        mediaType === 'floor_plan'
          ? 'floor plan'
          : mediaType === 'panorama_360'
            ? '360° panorama'
            : 'photo'
      return `${actor} removed ${readableType} "${label}"`
    }

    case 'ADMIN_INVITE': {
      const role = typeof after?.role === 'string' ? after.role.replace('_', ' ') : 'admin'
      return `${actor} invited ${label} as ${role}`
    }

    case 'ADMIN_STATUS_CHANGE': {
      if (before?.is_active !== after?.is_active) {
        return after?.is_active === false
          ? `${actor} deactivated partner account "${label}"`
          : `${actor} reactivated partner account "${label}"`
      }
      if (typeof after?.role === 'string' && before?.role !== after.role) {
        return `${actor} changed role of "${label}" to ${after.role.replace('_', ' ')}`
      }
      return `${actor} updated team status for "${label}"`
    }

    case 'INQUIRY_STATUS': {
      const prevStatus = typeof before?.status === 'string' ? before.status : null
      const nextStatus = typeof after?.status === 'string' ? after.status : null
      if (changedFields.includes('sla_escalated_at') && after?.sla_escalated_at) {
        return `${actor} escalated overdue inquiry from "${label}"`
      }
      if (prevStatus && nextStatus && prevStatus !== nextStatus) {
        return `${actor} updated inquiry status for "${label}" (${prevStatus} → ${nextStatus})`
      }
      return `${actor} updated inquiry for "${label}"`
    }

    default:
      return `${actor} performed action on "${label}"`
  }
}

export function isSystemAuditLog(log: Pick<AuditLogRow, 'actor_user_id' | 'actor_email'>): boolean {
  return log.actor_user_id === null || log.actor_email.toLowerCase() === SYSTEM_ACTOR_EMAIL
}

/**
 * Computes per-partner contribution metrics strictly from human admin audit events.
 * System-authored rows (e.g. `daily-maintenance` SLA/stale updates) are excluded so they
 * never distort any partner's KPI counts (Guardrail #2).
 */
export function computePartnerBreakdown(
  partners: PartnerSummaryProfile[],
  logs: AuditLogRow[],
): PartnerActivityMetrics[] {
  const byUserId = new Map<string, PartnerActivityMetrics>()

  for (const partner of partners) {
    byUserId.set(partner.user_id, {
      userId: partner.user_id,
      fullName: partner.full_name,
      email: partner.email,
      role: partner.role,
      isActive: partner.is_active,
      propertiesAdded: 0,
      propertiesEdited: 0,
      photosUploaded: 0,
      photosRemoved: 0,
      leadsUpdated: 0,
      totalActions: 0,
    })
  }

  for (const log of logs) {
    if (isSystemAuditLog(log) || !log.actor_user_id) continue

    const entry = byUserId.get(log.actor_user_id) ?? {
      userId: log.actor_user_id,
      fullName: log.actor_name,
      email: log.actor_email,
      role: 'partner_admin',
      isActive: true,
      propertiesAdded: 0,
      propertiesEdited: 0,
      photosUploaded: 0,
      photosRemoved: 0,
      leadsUpdated: 0,
      totalActions: 0,
    }

    entry.totalActions += 1
    if (log.entity_type === 'properties' && log.action === 'CREATE') {
      entry.propertiesAdded += 1
    } else if (log.entity_type === 'properties' && log.action === 'UPDATE') {
      entry.propertiesEdited += 1
    } else if (log.entity_type === 'property_media' && log.action === 'MEDIA_UPLOAD') {
      entry.photosUploaded += 1
    } else if (log.entity_type === 'property_media' && log.action === 'MEDIA_DELETE') {
      entry.photosRemoved += 1
    } else if (log.entity_type === 'inquiries' && log.action === 'INQUIRY_STATUS') {
      entry.leadsUpdated += 1
    }

    byUserId.set(log.actor_user_id, entry)
  }

  return Array.from(byUserId.values()).sort((a, b) => {
    if (b.totalActions !== a.totalActions) return b.totalActions - a.totalActions
    return a.fullName.localeCompare(b.fullName)
  })
}

export function formatRelativeTime(iso: string, nowMs: number = Date.now()): string {
  const ts = Date.parse(iso)
  if (Number.isNaN(ts)) return 'Unknown'
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000))
  if (diffSec < 60) return 'just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${String(diffMin)}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${String(diffHr)}h ago`
  const diffDays = Math.floor(diffHr / 24)
  if (diffDays < 30) return `${String(diffDays)}d ago`
  return new Date(ts).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function formatExactTimestamp(iso: string): string {
  const ts = Date.parse(iso)
  if (Number.isNaN(ts)) return iso
  return new Date(ts).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'medium',
  })
}

const FORMULA_INJECTION_PREFIX_RE = /^[=+\-@\t\r]/

/**
 * Escapes a single CSV cell per RFC 4180 and neutralizes Excel/Sheets formula injection
 * by prefixing cells beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` with a single quote.
 */
export function escapeCsvCell(value: unknown): string {
  let raw: string
  if (value === null || value === undefined) {
    raw = ''
  } else if (typeof value === 'string') {
    raw = value
  } else if (typeof value === 'number' || typeof value === 'boolean') {
    raw = String(value)
  } else {
    raw = JSON.stringify(value)
  }

  const sanitized = FORMULA_INJECTION_PREFIX_RE.test(raw) ? `'${raw}` : raw
  if (/[",\r\n]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`
  }
  return sanitized
}

type InquiryCsvRow = Database['public']['Tables']['inquiries']['Row']

const INQUIRY_CSV_COLUMNS: readonly (keyof InquiryCsvRow)[] = [
  'id',
  'created_at',
  'status',
  'inquiry_type',
  'client_name',
  'client_phone',
  'client_email',
  'property_id',
  'preferred_visit_at',
  'assigned_partner_id',
  'sla_escalated_at',
  'message',
  'internal_notes',
]

export function buildInquiriesCsv(rows: InquiryCsvRow[]): string {
  const header = INQUIRY_CSV_COLUMNS.map((col) => escapeCsvCell(col)).join(',')
  const body = rows.map((row) =>
    INQUIRY_CSV_COLUMNS.map((col) => escapeCsvCell(row[col])).join(','),
  )
  return [header, ...body].join('\r\n')
}
