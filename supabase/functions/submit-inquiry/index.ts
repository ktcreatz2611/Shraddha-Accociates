import { createClient } from 'npm:@supabase/supabase-js@2'
import { z } from 'npm:zod@3'

import { escapeHtml, sendBrevoEmail, sendTelegramAlert } from '../_shared/notify.ts'

const LOCAL_ORIGIN_PATTERN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/
const INDIAN_MOBILE_RE = /^[6-9]\d{9}$/
const RATE_LIMIT_MAX_SUBMISSIONS = 5
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000
const RATE_LIMIT_RETRY_AFTER_SECONDS = 900

function normalizeIndianPhone(raw: string): string | null {
  const digits = raw.replace(/\D+/g, '')
  if (digits.length === 10 && INDIAN_MOBILE_RE.test(digits)) {
    return digits
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    const stripped = digits.slice(1)
    return INDIAN_MOBILE_RE.test(stripped) ? stripped : null
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    const stripped = digits.slice(2)
    return INDIAN_MOBILE_RE.test(stripped) ? stripped : null
  }
  return null
}

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === 'string' && value.trim() === '') return undefined
  return value
}

const inquiryTypeSchema = z.enum(['callback', 'site_visit', 'brochure', 'general'])

const submitInquirySchema = z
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
            message: 'Please enter a valid 10-digit Indian mobile number.',
          })
          return z.NEVER
        }
        return normalized
      }),
    client_email: z.preprocess(
      emptyToUndefined,
      z.string().trim().email('Please enter a valid email address.').toLowerCase().optional(),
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
        .refine((val) => !Number.isNaN(Date.parse(val)), 'Please enter a valid visit date and time.')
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
    const isHoneypotTriggered = (data.website_url ?? '').trim().length > 0
    if (isHoneypotTriggered) return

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

interface ActivePartnerRow {
  id: string
  full_name: string
  email: string
  phones: string[]
  created_at: string
}

interface InquiryCreatedEvent {
  inquiryId: string
  inquiryType: z.infer<typeof inquiryTypeSchema>
  clientName: string
  clientPhone: string
  clientEmail: string | null
  propertyId: string | null
  propertyTitle: string | null
  preferredVisitAt: string | null
  message: string | null
  assignedPartnerId: string | null
  assignedPartnerName: string | null
  assignedPartnerEmail: string | null
}

function formatInquiryTypeLabel(type: z.infer<typeof inquiryTypeSchema>): string {
  switch (type) {
    case 'site_visit':
      return 'Site Visit Request'
    case 'brochure':
      return 'Brochure Request'
    case 'callback':
      return 'Callback Request'
    default:
      return 'General Inquiry'
  }
}

/**
 * Post-insert notification hook wired to Telegram Bot API + Brevo Free SMTP API.
 * All user-supplied values are escaped via `escapeHtml()` before entering HTML bodies.
 * Failures are non-fatal so lead capture never drops a buyer inquiry.
 */
async function onInquiryCreated(event: InquiryCreatedEvent): Promise<void> {
  try {
    const typeLabel = formatInquiryTypeLabel(event.inquiryType)
    const propertyLine = event.propertyTitle ?? 'General / Office Desk'
    const visitLine = event.preferredVisitAt
      ? new Date(event.preferredVisitAt).toLocaleString('en-IN', {
          timeZone: 'Asia/Kolkata',
          dateStyle: 'medium',
          timeStyle: 'short',
        })
      : null

    const telegramLines = [
      `New Lead — ${typeLabel}`,
      `Client: ${event.clientName}`,
      `Phone: +91 ${event.clientPhone}`,
      event.clientEmail ? `Email: ${event.clientEmail}` : null,
      `Property: ${propertyLine}`,
      visitLine ? `Preferred Visit (IST): ${visitLine}` : null,
      event.assignedPartnerName ? `Assigned To: ${event.assignedPartnerName}` : null,
      event.message ? `Note: ${event.message}` : null,
    ].filter((line): line is string => line !== null)

    const tasks: Promise<unknown>[] = [sendTelegramAlert(telegramLines.join('\n'))]

    if (event.assignedPartnerEmail) {
      const safePartnerName = escapeHtml(event.assignedPartnerName ?? 'Partner')
      const safeClientName = escapeHtml(event.clientName)
      const safeClientPhone = escapeHtml(event.clientPhone)
      const safeClientEmail = event.clientEmail ? escapeHtml(event.clientEmail) : 'Not provided'
      const safeProperty = escapeHtml(propertyLine)
      const safeType = escapeHtml(typeLabel)
      const safeVisit = visitLine ? escapeHtml(visitLine) : null
      const safeMessage = event.message ? escapeHtml(event.message) : null

      tasks.push(
        sendBrevoEmail({
          to: [
            {
              email: event.assignedPartnerEmail,
              name: event.assignedPartnerName ?? 'Shraddha Associates Partner',
            },
          ],
          subject: `New ${typeLabel}: ${event.clientName} — Shraddha Associates`,
          textContent: telegramLines.join('\n'),
          htmlContent: [
            `<div style="font-family:Arial,sans-serif;color:#0F1E36;line-height:1.5;">`,
            `<h2 style="margin:0 0 12px;color:#0F1E36;">New ${safeType} Assigned to ${safePartnerName}</h2>`,
            `<p><strong>Client:</strong> ${safeClientName}</p>`,
            `<p><strong>Phone:</strong> +91 ${safeClientPhone}</p>`,
            `<p><strong>Email:</strong> ${safeClientEmail}</p>`,
            `<p><strong>Property:</strong> ${safeProperty}</p>`,
            safeVisit ? `<p><strong>Preferred Visit (IST):</strong> ${safeVisit}</p>` : '',
            safeMessage ? `<p><strong>Message:</strong> ${safeMessage}</p>` : '',
            `<hr style="border:none;border-top:1px solid #cbd5e1;margin:16px 0;" />`,
            `<p style="font-size:12px;color:#475569;">Please follow up within 2 hours to avoid SLA escalation. — Shraddha Associates Partner Portal</p>`,
            `</div>`,
          ].join(''),
        }),
      )
    }

    if (event.clientEmail) {
      const safeClientName = escapeHtml(event.clientName)
      const safeProperty = escapeHtml(propertyLine)
      const safePartnerName = escapeHtml(event.assignedPartnerName ?? 'our advisory desk')
      const safeType = escapeHtml(typeLabel)
      const safeVisit = visitLine ? escapeHtml(visitLine) : null

      tasks.push(
        sendBrevoEmail({
          to: [{ email: event.clientEmail, name: event.clientName }],
          subject: `We received your ${typeLabel} — Shraddha Associates`,
          textContent: [
            `Hello ${event.clientName},`,
            '',
            `Thank you for contacting Shraddha Associates regarding ${propertyLine}.`,
            `Your ${typeLabel.toLowerCase()} has been assigned to ${event.assignedPartnerName ?? 'our advisory desk'}, who will reach out shortly.`,
            visitLine ? `Preferred visit slot (IST): ${visitLine}` : '',
            '',
            'Office: Office No. 216, 2nd Floor, MSX Tower-2, Alpha-1, Greater Noida',
          ]
            .filter(Boolean)
            .join('\n'),
          htmlContent: [
            `<div style="font-family:Arial,sans-serif;color:#0F1E36;line-height:1.5;">`,
            `<h2 style="margin:0 0 12px;color:#0F1E36;">Thank you, ${safeClientName}</h2>`,
            `<p>We have received your <strong>${safeType}</strong> regarding <strong>${safeProperty}</strong>.</p>`,
            `<p>Our partner <strong>${safePartnerName}</strong> will contact you shortly.</p>`,
            safeVisit ? `<p><strong>Preferred Visit (IST):</strong> ${safeVisit}</p>` : '',
            `<hr style="border:none;border-top:1px solid #cbd5e1;margin:16px 0;" />`,
            `<p style="font-size:12px;color:#475569;">Shraddha Associates — Office No. 216, 2nd Floor, MSX Tower-2, Alpha-1, Greater Noida</p>`,
            `</div>`,
          ].join(''),
        }),
      )
    }

    await Promise.allSettled(tasks)
  } catch (err: unknown) {
    console.error(
      JSON.stringify({
        event: 'submit_inquiry.notify_error',
        message: err instanceof Error ? err.message : String(err),
      }),
    )
  }
}

function getConfiguredOrigins(): Set<string> {
  const raw = Deno.env.get('ALLOWED_ORIGINS') ?? ''
  return new Set(
    raw
      .split(',')
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0),
  )
}

function buildCorsHeaders(req: Request): Headers {
  const headers = new Headers({
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Expose-Headers': 'Retry-After',
    Vary: 'Origin',
  })

  const origin = req.headers.get('origin')
  if (!origin) return headers

  const allowedOrigins = getConfiguredOrigins()
  if (LOCAL_ORIGIN_PATTERN.test(origin) || allowedOrigins.has(origin)) {
    headers.set('Access-Control-Allow-Origin', origin)
  }

  return headers
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Headers,
  extraHeaders?: Record<string, string>,
): Response {
  const headers = new Headers(corsHeaders)
  headers.set('Content-Type', 'application/json')
  if (extraHeaders) {
    for (const [key, value] of Object.entries(extraHeaders)) {
      headers.set(key, value)
    }
  }
  return new Response(JSON.stringify(body), { status, headers })
}

Deno.serve(async (req: Request): Promise<Response> => {
  const corsHeaders = buildCorsHeaders(req)

  if (req.method === 'OPTIONS') {
    const origin = req.headers.get('origin')
    if (origin && !corsHeaders.has('Access-Control-Allow-Origin')) {
      return new Response('Origin not allowed', { status: 403, headers: corsHeaders })
    }
    return new Response(null, { status: 204, headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405, corsHeaders)
  }

  const origin = req.headers.get('origin')
  if (origin && !corsHeaders.has('Access-Control-Allow-Origin')) {
    return jsonResponse({ error: 'Origin not allowed.' }, 403, corsHeaders)
  }

  let rawBody: unknown
  try {
    rawBody = await req.json()
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400, corsHeaders)
  }

  const parsed = submitInquirySchema.safeParse(rawBody)
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]
    return jsonResponse(
      {
        error: firstIssue ? firstIssue.message : 'Please check the form fields and try again.',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
      400,
      corsHeaders,
    )
  }

  const payload = parsed.data

  // Honeypot spam protection: return clean 200 fake-success WITHOUT touching the database.
  if ((payload.website_url ?? '').trim().length > 0) {
    return jsonResponse(
      {
        inquiry_id: null,
        assigned_partner: null,
        preferred_visit_at: null,
        inquiry_type: payload.inquiry_type,
        accepted: true,
      },
      200,
      corsHeaders,
    )
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('submit-inquiry: missing required Supabase environment variables')
    return jsonResponse({ error: 'Server configuration error.' }, 500, corsHeaders)
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })

  // 1. Validate optional linked property exists and is published (status != 'draft').
  let linkedProperty: {
    id: string
    title: string
    assigned_partner_id: string | null
  } | null = null

  if (payload.property_id) {
    const { data: propertyRow, error: propertyError } = await serviceClient
      .from('properties')
      .select('id, title, status, assigned_partner_id')
      .eq('id', payload.property_id)
      .maybeSingle()

    if (propertyError) {
      console.error('submit-inquiry: property lookup failed', propertyError.message)
      return jsonResponse({ error: 'Unable to verify selected property.' }, 500, corsHeaders)
    }

    if (!propertyRow || propertyRow.status === 'draft') {
      return jsonResponse(
        { error: 'The selected property is not available for public inquiries.' },
        400,
        corsHeaders,
      )
    }

    linkedProperty = {
      id: propertyRow.id,
      title: propertyRow.title,
      assigned_partner_id: propertyRow.assigned_partner_id,
    }
  }

  // 2. DB-backed rolling 15-minute rate limit per normalized Indian mobile number.
  const windowStartIso = new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString()
  const { count: recentCount, error: rateError } = await serviceClient
    .from('inquiries')
    .select('id', { count: 'exact', head: true })
    .eq('client_phone', payload.client_phone)
    .gte('created_at', windowStartIso)

  if (rateError) {
    console.error('submit-inquiry: rate limit check failed', rateError.message)
    return jsonResponse({ error: 'Unable to process inquiry right now.' }, 500, corsHeaders)
  }

  if (typeof recentCount === 'number' && recentCount >= RATE_LIMIT_MAX_SUBMISSIONS) {
    return jsonResponse(
      {
        error:
          'Too many inquiries submitted for this phone number. Please wait 15 minutes before trying again, or call our office directly.',
      },
      429,
      corsHeaders,
      { 'Retry-After': String(RATE_LIMIT_RETRY_AFTER_SECONDS) },
    )
  }

  // 3. Smart Partner Assignment: property's active partner, else deterministic round-robin.
  const { data: activePartnersData, error: partnersError } = await serviceClient
    .from('admin_profiles')
    .select('id, full_name, email, phones, created_at')
    .eq('is_active', true)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })

  if (partnersError) {
    console.error('submit-inquiry: active partner lookup failed', partnersError.message)
    return jsonResponse({ error: 'Unable to assign a partner right now.' }, 500, corsHeaders)
  }

  const activePartners = (activePartnersData ?? []) as ActivePartnerRow[]
  let assignedPartner: ActivePartnerRow | null = null

  if (linkedProperty?.assigned_partner_id) {
    assignedPartner =
      activePartners.find((partner) => partner.id === linkedProperty.assigned_partner_id) ?? null
  }

  if (!assignedPartner && activePartners.length > 0) {
    // Query each active partner's latest inquiry timestamp via idx_inquiries_partner_created_at
    // so round-robin remains accurate regardless of total inquiries count (never capped at 1000 rows).
    const partnerLatestResults = await Promise.all(
      activePartners.map(async (partner) => {
        const { data: latestRow, error: latestError } = await serviceClient
          .from('inquiries')
          .select('created_at')
          .eq('assigned_partner_id', partner.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()

        if (latestError) {
          throw new Error(latestError.message)
        }

        return {
          partner,
          lastAssignedMs: latestRow?.created_at ? Date.parse(latestRow.created_at) : -1,
        }
      }),
    ).catch((err: unknown) => {
      console.error(
        'submit-inquiry: round-robin lookup failed',
        err instanceof Error ? err.message : String(err),
      )
      return null
    })

    if (!partnerLatestResults) {
      return jsonResponse({ error: 'Unable to assign a partner right now.' }, 500, corsHeaders)
    }

    partnerLatestResults.sort((a, b) => {
      if (a.lastAssignedMs !== b.lastAssignedMs) {
        return a.lastAssignedMs - b.lastAssignedMs
      }
      const createdDiff = Date.parse(a.partner.created_at) - Date.parse(b.partner.created_at)
      if (createdDiff !== 0) return createdDiff
      return a.partner.id.localeCompare(b.partner.id)
    })

    assignedPartner = partnerLatestResults[0]?.partner ?? null
  }

  // 4. Insert inquiry with status = 'new' via server-side client.
  const { data: insertedInquiry, error: insertError } = await serviceClient
    .from('inquiries')
    .insert({
      property_id: linkedProperty?.id ?? null,
      client_name: payload.client_name,
      client_phone: payload.client_phone,
      client_email: payload.client_email ?? null,
      inquiry_type: payload.inquiry_type,
      preferred_visit_at: payload.preferred_visit_at ?? null,
      message: payload.message ?? null,
      assigned_partner_id: assignedPartner?.id ?? null,
      status: 'new',
      sla_escalated_at: null,
      internal_notes: null,
    })
    .select('id, inquiry_type, preferred_visit_at')
    .single()

  if (insertError || !insertedInquiry) {
    console.error('submit-inquiry: inquiry insert failed', insertError?.message ?? 'unknown')
    return jsonResponse(
      { error: 'Could not save your inquiry right now. Please try again.' },
      500,
      corsHeaders,
    )
  }

  // 5. Post-insert hook for Brevo email & Telegram partner alerts (non-fatal).
  await onInquiryCreated({
    inquiryId: insertedInquiry.id,
    inquiryType: payload.inquiry_type,
    clientName: payload.client_name,
    clientPhone: payload.client_phone,
    clientEmail: payload.client_email ?? null,
    propertyId: linkedProperty?.id ?? null,
    propertyTitle: linkedProperty?.title ?? null,
    preferredVisitAt: insertedInquiry.preferred_visit_at,
    message: payload.message ?? null,
    assignedPartnerId: assignedPartner?.id ?? null,
    assignedPartnerName: assignedPartner?.full_name ?? null,
    assignedPartnerEmail: assignedPartner?.email ?? null,
  })

  return jsonResponse(
    {
      inquiry_id: insertedInquiry.id,
      assigned_partner: assignedPartner
        ? {
            full_name: assignedPartner.full_name,
            phones: assignedPartner.phones,
          }
        : null,
      preferred_visit_at: insertedInquiry.preferred_visit_at,
      inquiry_type: insertedInquiry.inquiry_type,
    },
    201,
    corsHeaders,
  )
})
