import { z } from 'zod'

import type { InquiryStatus, InquiryType } from '@/features/inquiries/types'
import { normalizeIndianPhone } from '@/lib/whatsapp'

export const inquiryTypeSchema = z.enum(['callback', 'site_visit', 'brochure', 'general'])
export const inquiryStatusSchema = z.enum(['new', 'contacted', 'visit_scheduled', 'closed'])

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === 'string' && value.trim() === '') return undefined
  return value
}

/**
 * Zod schema validating public inquiry & site-visit submissions.
 * Matches server-side validation rules in `supabase/functions/submit-inquiry/index.ts`.
 */
export const inquiryFormSchema = z
  .object({
    client_name: z
      .string()
      .trim()
      .min(2, 'Please enter your full name (at least 2 characters).')
      .max(120, 'Name must be 120 characters or fewer.'),
    client_phone: z
      .string()
      .trim()
      .transform((val, ctx) => {
        const normalized = normalizeIndianPhone(val)
        if (!normalized) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Enter a valid 10-digit Indian mobile number.',
          })
          return z.NEVER
        }
        return normalized
      }),
    client_email: z.preprocess(
      emptyToUndefined,
      z.string().trim().email('Enter a valid email address.').toLowerCase().optional(),
    ),
    inquiry_type: inquiryTypeSchema,
    property_id: z.preprocess(
      emptyToUndefined,
      z.string().uuid('Invalid property reference.').optional(),
    ),
    preferred_visit_at: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .trim()
        .refine((val) => !Number.isNaN(Date.parse(val)), 'Choose a valid date and time.')
        .transform((val) => new Date(val).toISOString())
        .optional(),
    ),
    message: z.preprocess(
      emptyToUndefined,
      z.string().trim().max(1500, 'Message must be 1,500 characters or fewer.').optional(),
    ),
    website_url: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    // Allow bots filling the hidden honeypot field through so the server returns a clean fake 200.
    if ((data.website_url ?? '').trim().length > 0) return

    if (data.inquiry_type === 'site_visit') {
      if (!data.preferred_visit_at) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['preferred_visit_at'],
          message: 'Please choose a preferred date and time for your site visit.',
        })
        return
      }
      if (Date.parse(data.preferred_visit_at) <= Date.now()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['preferred_visit_at'],
          message: 'Preferred site visit date and time must be in the future.',
        })
      }
    } else if (data.preferred_visit_at && Date.parse(data.preferred_visit_at) <= Date.now()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['preferred_visit_at'],
        message: 'Preferred visit date and time must be in the future.',
      })
    }
  })

export type InquiryFormParsed = z.infer<typeof inquiryFormSchema>

export interface FilterableInquiryItem {
  id: string
  client_name: string
  client_phone: string
  client_email: string | null
  inquiry_type: InquiryType
  status: InquiryStatus
  message: string | null
  assigned_partner_id: string | null
  property_title?: string | null
}

export interface InboxFilterState {
  status: 'all' | InquiryStatus
  type: 'all' | InquiryType
  assignment: string // 'all' | 'mine' | '<partner_id>'
  search: string
}

/**
 * Pure client-side inbox filter helper for `/admin/messages`.
 */
export function filterInquiries<T extends FilterableInquiryItem>(
  items: readonly T[],
  filters: InboxFilterState,
  currentPartnerId: string | null,
): T[] {
  const normalizedQuery = filters.search.trim().toLowerCase()
  const phoneDigitsQuery = filters.search.replace(/\D+/g, '')

  return items.filter((item) => {
    if (filters.status !== 'all' && item.status !== filters.status) {
      return false
    }
    if (filters.type !== 'all' && item.inquiry_type !== filters.type) {
      return false
    }
    if (filters.assignment === 'mine') {
      if (!currentPartnerId || item.assigned_partner_id !== currentPartnerId) {
        return false
      }
    } else if (filters.assignment !== 'all') {
      if (item.assigned_partner_id !== filters.assignment) {
        return false
      }
    }

    if (normalizedQuery.length > 0) {
      const nameMatch = item.client_name.toLowerCase().includes(normalizedQuery)
      const messageMatch = (item.message ?? '').toLowerCase().includes(normalizedQuery)
      const emailMatch = (item.client_email ?? '').toLowerCase().includes(normalizedQuery)
      const propertyMatch = (item.property_title ?? '').toLowerCase().includes(normalizedQuery)
      const phoneMatch =
        phoneDigitsQuery.length > 0 && item.client_phone.replace(/\D+/g, '').includes(phoneDigitsQuery)
      if (!nameMatch && !messageMatch && !emailMatch && !propertyMatch && !phoneMatch) {
        return false
      }
    }

    return true
  })
}
