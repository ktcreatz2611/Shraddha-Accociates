import type {
  AdminInquiryRow,
  InboxPartnerOption,
  UpdateInquiryInput,
} from '@/features/admin-messages/types'
import { inquiryStatusSchema, inquiryTypeSchema } from '@/features/inquiries/schemas'
import type { InquiryStatus, InquiryType } from '@/features/inquiries/types'
import { getSupabaseClient } from '@/lib/supabase'

export const ADMIN_INQUIRIES_QUERY_KEY = ['admin-inquiries'] as const
export const ADMIN_NEW_INQUIRY_COUNT_KEY = ['admin-inquiries-new-count'] as const
export const INBOX_PARTNERS_QUERY_KEY = ['admin-inbox-partners'] as const

interface DbInquiryWithProperty {
  id: string
  property_id: string | null
  client_name: string
  client_phone: string
  client_email: string | null
  inquiry_type: string
  preferred_visit_at: string | null
  message: string | null
  assigned_partner_id: string | null
  status: string
  sla_escalated_at: string | null
  internal_notes: string | null
  created_at: string
  updated_at: string
  properties: { id: string; title: string; slug: string } | null
}

function normalizeStatus(value: string): InquiryStatus {
  const parsed = inquiryStatusSchema.safeParse(value)
  return parsed.success ? parsed.data : 'new'
}

function normalizeType(value: string): InquiryType {
  const parsed = inquiryTypeSchema.safeParse(value)
  return parsed.success ? parsed.data : 'general'
}

/**
 * Fetches all partners in `admin_profiles` for reassignment & filter dropdowns.
 */
export async function fetchInboxPartners(): Promise<InboxPartnerOption[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('admin_profiles')
    .select('id, full_name, is_active')
    .order('is_active', { ascending: false })
    .order('full_name', { ascending: true })

  if (error) {
    throw new Error(error.message || 'Unable to load partner list.')
  }

  return data
}

/**
 * Fetches all inquiries with linked property details and resolved partner names.
 */
export async function fetchAdminInquiries(): Promise<AdminInquiryRow[]> {
  const supabase = getSupabaseClient()

  const [{ data: inquiryRows, error: inquiryError }, { data: partnerRows, error: partnerError }] =
    await Promise.all([
      supabase
        .from('inquiries')
        .select(
          'id, property_id, client_name, client_phone, client_email, inquiry_type, preferred_visit_at, message, assigned_partner_id, status, sla_escalated_at, internal_notes, created_at, updated_at, properties(id, title, slug)',
        )
        .order('created_at', { ascending: false }),
      supabase.from('admin_profiles').select('id, full_name'),
    ])

  if (inquiryError) {
    throw new Error(inquiryError.message || 'Unable to load inquiries.')
  }
  if (partnerError) {
    throw new Error(partnerError.message || 'Unable to load partner names.')
  }

  const partnerMap = new Map<string, string>()
  for (const partner of partnerRows) {
    partnerMap.set(partner.id, partner.full_name)
  }

  const rows = inquiryRows as unknown as DbInquiryWithProperty[]
  return rows.map((row) => ({
    id: row.id,
    property_id: row.property_id,
    property_title: row.properties?.title ?? null,
    property_slug: row.properties?.slug ?? null,
    client_name: row.client_name,
    client_phone: row.client_phone,
    client_email: row.client_email,
    inquiry_type: normalizeType(row.inquiry_type),
    preferred_visit_at: row.preferred_visit_at,
    message: row.message,
    assigned_partner_id: row.assigned_partner_id,
    assigned_partner_name: row.assigned_partner_id
      ? (partnerMap.get(row.assigned_partner_id) ?? 'Former Partner')
      : null,
    status: normalizeStatus(row.status),
    sla_escalated_at: row.sla_escalated_at,
    internal_notes: row.internal_notes,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }))
}

/**
 * Counts inquiries currently marked `status = 'new'` for the sidebar unread badge.
 */
export async function fetchNewInquiryCount(): Promise<number> {
  const supabase = getSupabaseClient()
  const { count, error } = await supabase
    .from('inquiries')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'new')

  if (error) {
    throw new Error(error.message || 'Unable to count unread inquiries.')
  }

  return typeof count === 'number' ? count : 0
}

/**
 * Updates inquiry status, assigned partner, and internal notes using the authenticated admin
 * session so Postgres `record_admin_audit()` records `INQUIRY_STATUS` under the real acting partner.
 */
export async function updateAdminInquiry(input: UpdateInquiryInput): Promise<void> {
  const supabase = getSupabaseClient()
  const normalizedNotes =
    input.internal_notes !== null && input.internal_notes.trim().length > 0
      ? input.internal_notes.trim()
      : null

  const { error } = await supabase
    .from('inquiries')
    .update({
      status: input.status,
      assigned_partner_id: input.assigned_partner_id,
      internal_notes: normalizedNotes,
    })
    .eq('id', input.id)

  if (error) {
    throw new Error(error.message || 'Failed to save inquiry updates.')
  }
}
