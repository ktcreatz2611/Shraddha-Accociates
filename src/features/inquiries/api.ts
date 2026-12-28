import { FunctionsHttpError } from '@supabase/supabase-js'
import { z } from 'zod'

import { inquiryTypeSchema } from '@/features/inquiries/schemas'
import type {
  BoundPropertyInfo,
  PublicPartnerCardData,
  SubmitInquiryPayload,
  SubmitInquiryResponse,
} from '@/features/inquiries/types'
import { DEFAULT_OFFICE_CONTACTS } from '@/lib/constants'
import { getSupabaseClient } from '@/lib/supabase'

const submitInquiryResponseSchema = z.object({
  inquiry_id: z.string().nullable(),
  assigned_partner: z
    .object({
      full_name: z.string(),
      phones: z.array(z.string()),
    })
    .nullable(),
  preferred_visit_at: z.string().nullable(),
  inquiry_type: inquiryTypeSchema,
  accepted: z.boolean().optional(),
})

export const PUBLIC_PARTNERS_QUERY_KEY = ['public-partner-contacts'] as const

async function extractFunctionErrorMessage(error: unknown): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    const response = error.context as Response | undefined
    if (response) {
      try {
        const body = (await response.json()) as { error?: unknown }
        if (typeof body.error === 'string' && body.error.trim().length > 0) {
          return body.error
        }
      } catch {
        // Non-JSON response body; fall back to default error message.
      }
      if (response.status === 429) {
        return 'Too many inquiries submitted for this phone number. Please wait 15 minutes before trying again.'
      }
    }
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message
  }
  return 'Could not submit your inquiry right now. Please try again or call our office directly.'
}

/**
 * Submits a public buyer inquiry or site-visit request via the `submit-inquiry` Edge Function.
 */
export async function submitInquiry(
  payload: SubmitInquiryPayload,
): Promise<SubmitInquiryResponse> {
  const supabase = getSupabaseClient()
  const result = await supabase.functions.invoke<unknown>('submit-inquiry', {
    body: payload,
  })

  if (result.error) {
    throw new Error(await extractFunctionErrorMessage(result.error))
  }

  const parsed = submitInquiryResponseSchema.safeParse(result.data)
  if (!parsed.success) {
    throw new Error('Unexpected response from inquiry service. Please try again.')
  }

  return parsed.data.accepted !== undefined
    ? {
        inquiry_id: parsed.data.inquiry_id,
        assigned_partner: parsed.data.assigned_partner,
        preferred_visit_at: parsed.data.preferred_visit_at,
        inquiry_type: parsed.data.inquiry_type,
        accepted: parsed.data.accepted,
      }
    : {
        inquiry_id: parsed.data.inquiry_id,
        assigned_partner: parsed.data.assigned_partner,
        preferred_visit_at: parsed.data.preferred_visit_at,
        inquiry_type: parsed.data.inquiry_type,
      }
}

const LEAD_CONTACT_EMAIL = 'rahuljumar@gmail.com'

function sortPublicPartners(partners: PublicPartnerCardData[]): PublicPartnerCardData[] {
  return [...partners].sort((a, b) => {
    const aIsLead = a.email.toLowerCase() === LEAD_CONTACT_EMAIL
    const bIsLead = b.email.toLowerCase() === LEAD_CONTACT_EMAIL
    if (aIsLead !== bIsLead) return aIsLead ? -1 : 1
    return a.full_name.localeCompare(b.full_name)
  })
}

/**
 * Loads active founding partner contact cards from `public.public_partner_contacts`,
 * keeping Rahul Kumar first and falling back gracefully to verified office defaults if unavailable.
 */
export async function fetchPublicPartners(): Promise<PublicPartnerCardData[]> {
  try {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('public_partner_contacts')
      .select('id, full_name, phones, email')
      .order('full_name', { ascending: true })

    if (error || data.length === 0) {
      return [...DEFAULT_OFFICE_CONTACTS]
    }

    return sortPublicPartners(
      data.map((row) => ({
        id: row.id,
        full_name: row.full_name,
        phones: Array.isArray(row.phones) ? row.phones : [],
        email: row.email,
      })),
    )
  } catch {
    return [...DEFAULT_OFFICE_CONTACTS]
  }
}

/**
 * Resolves minimal public property context from `?property=<slug>` for pre-binding the Contact form.
 */
export async function fetchPublicPropertyBriefBySlug(
  slug: string,
): Promise<BoundPropertyInfo | null> {
  const trimmed = slug.trim()
  if (!trimmed) return null

  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('properties')
    .select('id, slug, title, address, sector_location')
    .eq('slug', trimmed)
    .neq('status', 'draft')
    .maybeSingle()

  if (error || !data) {
    return null
  }

  return {
    id: data.id,
    slug: data.slug,
    title: data.title,
    address: data.address,
    sector_location: data.sector_location,
  }
}
