export type InquiryType = 'callback' | 'site_visit' | 'brochure' | 'general'
export type InquiryStatus = 'new' | 'contacted' | 'visit_scheduled' | 'closed'

export type PublicFormInquiryType = 'callback' | 'site_visit' | 'general'

export const INQUIRY_TYPE_LABELS: Record<InquiryType, string> = {
  callback: 'Callback',
  site_visit: 'Site Visit',
  brochure: 'Brochure',
  general: 'General',
}

export const INQUIRY_STATUS_LABELS: Record<InquiryStatus, string> = {
  new: 'New',
  contacted: 'Contacted',
  visit_scheduled: 'Visit Scheduled',
  closed: 'Closed',
}

export interface SubmitInquiryPayload {
  client_name: string
  client_phone: string
  client_email?: string
  inquiry_type: InquiryType
  property_id?: string
  preferred_visit_at?: string
  message?: string
  website_url?: string
}

export interface AssignedPartnerSummary {
  full_name: string
  phones: string[]
}

export interface SubmitInquiryResponse {
  inquiry_id: string | null
  assigned_partner: AssignedPartnerSummary | null
  preferred_visit_at: string | null
  inquiry_type: InquiryType
  accepted?: boolean
}

export interface PublicPartnerCardData {
  id: string
  full_name: string
  phones: readonly string[]
  email: string
}

export interface BoundPropertyInfo {
  id: string
  slug: string
  title: string
  address: string
  sector_location: string
}
