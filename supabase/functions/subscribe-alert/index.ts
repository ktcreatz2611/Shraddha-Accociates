import { createClient } from 'npm:@supabase/supabase-js@2'
import { z } from 'npm:zod@3'

const LOCAL_ORIGIN_PATTERN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/
const INDIAN_MOBILE_RE = /^[6-9]\d{9}$/
const RATE_LIMIT_MAX_SUBMISSIONS = 5
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000
const RATE_LIMIT_RETRY_AFTER_SECONDS = 900

function normalizeIndianPhone(raw: string): string | null {
  const digits = raw.replace(/\D+/g, '')
  if (digits.length === 10 && INDIAN_MOBILE_RE.test(digits)) return digits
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

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&')
}

const subscribeAlertSchema = z.object({
  client_name: z
    .string()
    .trim()
    .min(2, 'Please enter your full name (at least 2 characters).')
    .max(120, 'Name must be 120 characters or fewer.'),
  client_email: z
    .string()
    .trim()
    .email('Please enter a valid email address.')
    .max(254, 'Email address is too long.')
    .transform((val) => val.toLowerCase()),
  client_phone: z.preprocess(
    emptyToUndefined,
    z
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
      })
      .optional(),
  ),
  category: z.preprocess(
    emptyToUndefined,
    z.enum(['residential', 'commercial', 'industrial']).optional(),
  ),
  transaction_type: z.preprocess(
    emptyToUndefined,
    z.enum(['sale', 'purchase', 'rent']).optional(),
  ),
  max_price_inr: z.preprocess(
    (val) => {
      if (val === '' || val === null || val === undefined) return undefined
      const num = typeof val === 'number' ? val : Number(val)
      return Number.isFinite(num) ? Math.round(num) : NaN
    },
    z
      .number()
      .int('Budget must be a whole number in INR.')
      .positive('Budget must be greater than zero.')
      .max(1_000_000_000_000, 'Budget exceeds maximum supported limit.')
      .optional(),
  ),
  min_bedrooms: z.preprocess(
    (val) => {
      if (val === '' || val === null || val === undefined) return undefined
      const num = typeof val === 'number' ? val : Number(val)
      return Number.isFinite(num) ? Math.trunc(num) : NaN
    },
    z
      .number()
      .int('Bedrooms must be a whole number.')
      .min(0, 'Bedrooms cannot be negative.')
      .max(20, 'Bedrooms must be 20 or fewer.')
      .optional(),
  ),
  sector_location: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(120, 'Sector must be 120 characters or fewer.').optional(),
  ),
  website_url: z.string().optional(),
})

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

  const parsed = subscribeAlertSchema.safeParse(rawBody)
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]
    return jsonResponse(
      {
        error: firstIssue ? firstIssue.message : 'Please check your alert details and try again.',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
      400,
      corsHeaders,
    )
  }

  const payload = parsed.data

  // Honeypot spam protection: return 200 OK with zero DB writes.
  if ((payload.website_url ?? '').trim().length > 0) {
    return jsonResponse({ alert_id: null, subscribed: true }, 200, corsHeaders)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('subscribe-alert: missing required Supabase environment variables')
    return jsonResponse({ error: 'Server configuration error.' }, 500, corsHeaders)
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })

  // DB-backed rolling 15-minute rate limit per normalized email (indexed by idx_property_alerts_email_created_at).
  const windowStartIso = new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString()
  const { count: recentCount, error: rateError } = await serviceClient
    .from('property_alerts')
    .select('id', { count: 'exact', head: true })
    .ilike('client_email', escapeLikePattern(payload.client_email))
    .gte('created_at', windowStartIso)

  if (rateError) {
    console.error('subscribe-alert: rate limit check failed', rateError.message)
    return jsonResponse({ error: 'Unable to save alert right now.' }, 500, corsHeaders)
  }

  if (typeof recentCount === 'number' && recentCount >= RATE_LIMIT_MAX_SUBMISSIONS) {
    return jsonResponse(
      {
        error:
          'Too many alert requests for this email address. Please wait 15 minutes before creating another alert.',
      },
      429,
      corsHeaders,
      { 'Retry-After': String(RATE_LIMIT_RETRY_AFTER_SECONDS) },
    )
  }

  const { data: inserted, error: insertError } = await serviceClient
    .from('property_alerts')
    .insert({
      client_name: payload.client_name,
      client_email: payload.client_email,
      client_phone: payload.client_phone ?? null,
      category: payload.category ?? null,
      transaction_type: payload.transaction_type ?? null,
      max_price_inr: payload.max_price_inr ?? null,
      min_bedrooms: payload.min_bedrooms ?? null,
      sector_location: payload.sector_location ?? null,
      is_active: true,
    })
    .select('id')
    .single()

  if (insertError || !inserted) {
    console.error('subscribe-alert: insert failed', insertError?.message ?? 'unknown')
    return jsonResponse({ error: 'Could not save property alert right now.' }, 500, corsHeaders)
  }

  return jsonResponse({ alert_id: inserted.id, subscribed: true }, 201, corsHeaders)
})
