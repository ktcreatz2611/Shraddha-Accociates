import { createClient } from 'npm:@supabase/supabase-js@2'
import { z } from 'npm:zod@3'

import { escapeHtml, sendBrevoEmail } from '../_shared/notify.ts'

const LOCAL_ORIGIN_PATTERN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/

const requestSchema = z.object({
  property_id: z.string().uuid('Valid property_id UUID is required.'),
})

interface PropertyRow {
  id: string
  slug: string
  title: string
  category: string
  transaction_type: string
  status: string
  price_inr: number
  bedrooms: number | null
  sector_location: string
}

interface AlertRow {
  id: string
  client_name: string
  client_email: string
  category: string | null
  transaction_type: string | null
  max_price_inr: number | null
  min_bedrooms: number | null
  sector_location: string | null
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

function jsonResponse(body: Record<string, unknown>, status: number, corsHeaders: Headers): Response {
  const headers = new Headers(corsHeaders)
  headers.set('Content-Type', 'application/json')
  return new Response(JSON.stringify(body), { status, headers })
}

function formatInrCompact(amount: number, transactionType: string): string {
  const formatted =
    amount >= 10_000_000
      ? `₹${(amount / 10_000_000).toFixed(2).replace(/\.?0+$/, '')} Cr`
      : amount >= 100_000
        ? `₹${(amount / 100_000).toFixed(2).replace(/\.?0+$/, '')} Lakh`
        : `₹${new Intl.NumberFormat('en-IN').format(Math.round(amount))}`
  return transactionType === 'rent' ? `${formatted}/mo` : formatted
}

function matchesAlert(property: PropertyRow, alert: AlertRow): boolean {
  if (alert.category && alert.category !== property.category) return false
  if (alert.transaction_type && alert.transaction_type !== property.transaction_type) return false
  if (alert.max_price_inr !== null && alert.max_price_inr < property.price_inr) return false
  if (alert.min_bedrooms !== null) {
    if (property.bedrooms === null || property.bedrooms < alert.min_bedrooms) return false
  }
  if (alert.sector_location && alert.sector_location.trim().length > 0) {
    const wanted = alert.sector_location.trim().toLowerCase()
    const actual = property.sector_location.toLowerCase()
    if (!actual.includes(wanted)) return false
  }
  return true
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

  const authHeader = req.headers.get('authorization') ?? ''
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim())
  const token = match?.[1]?.trim()
  if (!token) {
    return jsonResponse({ error: 'Authentication required.' }, 401, corsHeaders)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('match-property-alerts: missing Supabase environment variables')
    return jsonResponse({ error: 'Server configuration error.' }, 500, corsHeaders)
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })

  const { data: userData, error: userError } = await serviceClient.auth.getUser(token)
  if (userError || !userData.user) {
    return jsonResponse({ error: 'Invalid or expired session token.' }, 401, corsHeaders)
  }

  const { data: callerProfile, error: profileError } = await serviceClient
    .from('admin_profiles')
    .select('id, is_active')
    .eq('user_id', userData.user.id)
    .maybeSingle()

  if (profileError) {
    console.error('match-property-alerts: admin check failed', profileError.message)
    return jsonResponse({ error: 'Unable to verify permissions.' }, 500, corsHeaders)
  }

  if (!callerProfile || !callerProfile.is_active) {
    return jsonResponse({ error: 'Active admin account required.' }, 403, corsHeaders)
  }

  let rawBody: unknown
  try {
    rawBody = await req.json()
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400, corsHeaders)
  }

  const parsed = requestSchema.safeParse(rawBody)
  if (!parsed.success) {
    return jsonResponse({ error: parsed.error.issues[0]?.message ?? 'Invalid request.' }, 400, corsHeaders)
  }

  const { data: property, error: propertyError } = await serviceClient
    .from('properties')
    .select('id, slug, title, category, transaction_type, status, price_inr, bedrooms, sector_location')
    .eq('id', parsed.data.property_id)
    .maybeSingle()

  if (propertyError) {
    console.error('match-property-alerts: property lookup failed', propertyError.message)
    return jsonResponse({ error: 'Unable to load property.' }, 500, corsHeaders)
  }

  if (!property) {
    return jsonResponse({ error: 'Property not found.' }, 404, corsHeaders)
  }

  const prop = property as PropertyRow
  if (prop.status !== 'available') {
    return jsonResponse({ matched_count: 0, notified_count: 0, skipped: true }, 200, corsHeaders)
  }

  const { data: alertsData, error: alertsError } = await serviceClient
    .from('property_alerts')
    .select(
      'id, client_name, client_email, category, transaction_type, max_price_inr, min_bedrooms, sector_location',
    )
    .eq('is_active', true)
    .or(`category.is.null,category.eq.${prop.category}`)
    .or(`transaction_type.is.null,transaction_type.eq.${prop.transaction_type}`)

  if (alertsError) {
    console.error('match-property-alerts: alerts lookup failed', alertsError.message)
    return jsonResponse({ error: 'Unable to fetch saved alerts.' }, 500, corsHeaders)
  }

  const matched = ((alertsData ?? []) as AlertRow[]).filter((alert) => matchesAlert(prop, alert))
  const priceLabel = formatInrCompact(prop.price_inr, prop.transaction_type)
  const siteBase = (Deno.env.get('PUBLIC_SITE_URL') ?? '').trim().replace(/\/$/, '')
  const listingUrl = siteBase ? `${siteBase}/properties/${prop.slug}` : `/properties/${prop.slug}`

  const sendResults = await Promise.all(
    matched.map((alert) => {
      const safeName = escapeHtml(alert.client_name)
      const safeTitle = escapeHtml(prop.title)
      const safeSector = escapeHtml(prop.sector_location)
      const safePrice = escapeHtml(priceLabel)
      const safeCategory = escapeHtml(prop.category)
      const safeTransaction = escapeHtml(prop.transaction_type)
      const safeUrl = escapeHtml(listingUrl)

      return sendBrevoEmail({
        to: [{ email: alert.client_email, name: alert.client_name }],
        subject: `New Match in ${prop.sector_location}: ${prop.title} — Shraddha Associates`,
        textContent: [
          `Hello ${alert.client_name},`,
          '',
          `A newly published property matches your saved search on Shraddha Associates:`,
          `${prop.title}`,
          `${prop.sector_location} | ${prop.category} (${prop.transaction_type}) | ${priceLabel}`,
          `View listing: ${listingUrl}`,
          '',
          'Office No. 216, 2nd Floor, MSX Tower-2, Alpha-1, Greater Noida',
        ].join('\n'),
        htmlContent: [
          `<div style="font-family:Arial,sans-serif;color:#0F1E36;line-height:1.5;">`,
          `<h2 style="margin:0 0 12px;color:#0F1E36;">New Property Match</h2>`,
          `<p>Hello ${safeName}, a newly listed property matches your saved alert:</p>`,
          `<p><strong>${safeTitle}</strong><br />${safeSector} · ${safeCategory} (${safeTransaction}) · <strong>${safePrice}</strong></p>`,
          siteBase
            ? `<p><a href="${safeUrl}" style="color:#B84F14;font-weight:bold;">View Property Details</a></p>`
            : `<p>Reference path: <code>${safeUrl}</code></p>`,
          `<hr style="border:none;border-top:1px solid #cbd5e1;margin:16px 0;" />`,
          `<p style="font-size:12px;color:#475569;">Shraddha Associates — Office No. 216, 2nd Floor, MSX Tower-2, Alpha-1, Greater Noida</p>`,
          `</div>`,
        ].join(''),
      })
    }),
  )

  const notifiedCount = sendResults.filter((r) => r.sent).length

  return jsonResponse(
    {
      matched_count: matched.length,
      notified_count: notifiedCount,
    },
    200,
    corsHeaders,
  )
})
