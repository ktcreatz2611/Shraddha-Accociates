import type { InquiryStatus, InquiryType } from '@/features/inquiries/types'

export interface AdminInquiryRow {
  id: string
  property_id: string | null
  property_title: string | null
  property_slug: string | null
  client_name: string
  client_phone: string
  client_email: string | null
  inquiry_type: InquiryType
  preferred_visit_at: string | null
  message: string | null
  assigned_partner_id: string | null
  assigned_partner_name: string | null
  status: InquiryStatus
  sla_escalated_at: string | null
  internal_notes: string | null
  created_at: string
  updated_at: string
}

export interface InboxPartnerOption {
  id: string
  full_name: string
  is_active: boolean
}

export interface UpdateInquiryInput {
  id: string
  status: InquiryStatus
  assigned_partner_id: string | null
  internal_notes: string | null
}
