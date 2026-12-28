import type { Json } from '@/types/database'

export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'MEDIA_UPLOAD'
  | 'MEDIA_DELETE'
  | 'ADMIN_INVITE'
  | 'ADMIN_STATUS_CHANGE'
  | 'INQUIRY_STATUS'

export type AuditEntityType =
  | 'properties'
  | 'property_media'
  | 'admin_profiles'
  | 'inquiries'

export type AuditDateRange = '24h' | '7d' | '30d' | 'all'

export interface AuditLogRow {
  id: string
  actor_user_id: string | null
  actor_name: string
  actor_email: string
  action: AuditAction
  entity_type: string
  entity_id: string | null
  entity_label: string
  diff: NonNullable<Json>
  created_at: string
}

export interface AuditFilters {
  actorEmail: string
  action: 'all' | AuditAction
  entityType: 'all' | AuditEntityType
  dateRange: AuditDateRange
}

export interface DashboardKpis {
  activeListings: number
  newInquiries: number
  scheduledVisits: number
  actionsLast7Days: number
  staleListingsCount: number
}

export interface PartnerSummaryProfile {
  id: string
  user_id: string
  full_name: string
  email: string
  role: string
  is_active: boolean
}

export interface PartnerActivityMetrics {
  userId: string
  fullName: string
  email: string
  role: string
  isActive: boolean
  propertiesAdded: number
  propertiesEdited: number
  photosUploaded: number
  photosRemoved: number
  leadsUpdated: number
  totalActions: number
}

export interface FreeTierHealthStats {
  propertiesCount: number
  propertyMediaCount: number
  inquiriesCount: number
  propertyAlertsCount: number
  adminProfilesCount: number
  adminAuditLogsCount: number
  dbSizeBytes: number
}

export interface DiffEntry {
  field: string
  before: unknown
  after: unknown
  changed: boolean
}

export interface ParsedAuditDiff {
  mode: 'create' | 'update' | 'delete' | 'unknown'
  entries: DiffEntry[]
  changedCount: number
}

export const AUDIT_ACTION_OPTIONS: readonly { value: AuditAction; label: string }[] = [
  { value: 'CREATE', label: 'Create' },
  { value: 'UPDATE', label: 'Update' },
  { value: 'DELETE', label: 'Delete' },
  { value: 'MEDIA_UPLOAD', label: 'Media Upload' },
  { value: 'MEDIA_DELETE', label: 'Media Delete' },
  { value: 'ADMIN_INVITE', label: 'Admin Invite' },
  { value: 'ADMIN_STATUS_CHANGE', label: 'Admin Status Change' },
  { value: 'INQUIRY_STATUS', label: 'Inquiry Update' },
]

export const AUDIT_ENTITY_OPTIONS: readonly { value: AuditEntityType; label: string }[] = [
  { value: 'properties', label: 'Properties' },
  { value: 'property_media', label: 'Property Media' },
  { value: 'admin_profiles', label: 'Admin Profiles' },
  { value: 'inquiries', label: 'Inquiries' },
]

export const AUDIT_DATE_RANGE_OPTIONS: readonly { value: AuditDateRange; label: string }[] = [
  { value: '24h', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'all', label: 'All time' },
]

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  CREATE: 'Create',
  UPDATE: 'Update',
  DELETE: 'Delete',
  MEDIA_UPLOAD: 'Media Upload',
  MEDIA_DELETE: 'Media Delete',
  ADMIN_INVITE: 'Admin Invite',
  ADMIN_STATUS_CHANGE: 'Team Change',
  INQUIRY_STATUS: 'Lead Update',
}

export const AUDIT_ENTITY_LABELS: Record<string, string> = {
  properties: 'Property',
  property_media: 'Media',
  admin_profiles: 'Admin Team',
  inquiries: 'Inquiry',
}
