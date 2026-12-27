import { createClient } from 'npm:@supabase/supabase-js@2'
import { z } from 'npm:zod@3'

const LOCAL_ORIGIN_PATTERN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/
const CLOUDINARY_FOLDER_PREFIX = 'shraddha-associates/'

const signUploadSchema = z.object({
  action: z.literal('sign_upload'),
  property_id: z.string().uuid('Valid property ID is required.'),
  media_type: z.enum(['photo', 'floor_plan', 'panorama_360']),
})

const deleteMediaSchema = z.object({
  action: z.literal('delete_media'),
  media_id: z.string().uuid('Valid media ID is required.'),
})

const requestSchema = z.discriminatedUnion('action', [signUploadSchema, deleteMediaSchema])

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

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.get('authorization') ?? ''
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim())
  if (!match || !match[1]) return null
  return match[1].trim()
}

function isLocalSupabaseHost(supabaseUrl: string): boolean {
  try {
    const hostname = new URL(supabaseUrl).hostname.toLowerCase()
    return hostname === '127.0.0.1' || hostname === 'localhost' || hostname === 'kong'
  } catch {
    return false
  }
}

async function signCloudinaryParams(
  params: Record<string, string | number>,
  apiSecret: string,
): Promise<string> {
  const sortedEntries = Object.entries(params).sort(([a], [b]) => a.localeCompare(b))
  const serialized = sortedEntries.map(([k, v]) => `${k}=${String(v)}`).join('&') + apiSecret
  const data = new TextEncoder().encode(serialized)
  const digest = await crypto.subtle.digest('SHA-1', data)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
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

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const cloudinaryCloudName = Deno.env.get('CLOUDINARY_CLOUD_NAME')
  const cloudinaryApiKey = Deno.env.get('CLOUDINARY_API_KEY')
  const cloudinaryApiSecret = Deno.env.get('CLOUDINARY_API_SECRET')

  if (
    !supabaseUrl ||
    !supabaseAnonKey ||
    !serviceRoleKey ||
    !cloudinaryCloudName ||
    !cloudinaryApiKey ||
    !cloudinaryApiSecret
  ) {
    console.error('cloudinary-media: missing required server environment variables')
    return jsonResponse({ error: 'Server media configuration error.' }, 500, corsHeaders)
  }

  const token = extractBearerToken(req)
  if (!token) {
    return jsonResponse({ error: 'Authentication required.' }, 401, corsHeaders)
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })

  // Strictly verify Bearer JWT via Supabase Auth (never trust unverified decoded tokens).
  const { data: userData, error: userError } = await serviceClient.auth.getUser(token)
  if (userError || !userData.user) {
    return jsonResponse({ error: 'Invalid or expired authentication token.' }, 401, corsHeaders)
  }

  // Both active super_admin and active partner_admin are allowed; deactivated/non-admins get 403.
  const { data: callerProfile, error: callerError } = await serviceClient
    .from('admin_profiles')
    .select('id, role, is_active')
    .eq('user_id', userData.user.id)
    .maybeSingle()

  if (callerError) {
    console.error('cloudinary-media: failed to verify caller profile', callerError.message)
    return jsonResponse({ error: 'Failed to verify administrator permissions.' }, 500, corsHeaders)
  }

  if (!callerProfile || !callerProfile.is_active) {
    return jsonResponse(
      { error: 'Forbidden: active administrator permissions are required.' },
      403,
      corsHeaders,
    )
  }

  let rawBody: unknown
  try {
    rawBody = await req.json()
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400, corsHeaders)
  }

  const parsed = requestSchema.safeParse(rawBody)
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]
    return jsonResponse(
      {
        error: firstIssue ? firstIssue.message : 'Invalid request payload.',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
      400,
      corsHeaders,
    )
  }

  const payload = parsed.data

  if (payload.action === 'sign_upload') {
    const { data: propertyRow, error: propertyError } = await serviceClient
      .from('properties')
      .select('id')
      .eq('id', payload.property_id)
      .maybeSingle()

    if (propertyError) {
      console.error('cloudinary-media: property lookup failed', propertyError.message)
      return jsonResponse({ error: 'Failed to verify target property.' }, 500, corsHeaders)
    }

    if (!propertyRow) {
      return jsonResponse({ error: 'Property not found.' }, 404, corsHeaders)
    }

    const timestamp = Math.floor(Date.now() / 1000)
    const folder = `${CLOUDINARY_FOLDER_PREFIX}${payload.property_id}`
    const signature = await signCloudinaryParams({ folder, timestamp }, cloudinaryApiSecret)

    return jsonResponse(
      {
        signature,
        timestamp,
        folder,
        api_key: cloudinaryApiKey,
        cloud_name: cloudinaryCloudName,
      },
      200,
      corsHeaders,
    )
  }

  // payload.action === 'delete_media'
  const { data: mediaRow, error: mediaError } = await serviceClient
    .from('property_media')
    .select('id, property_id, cloudinary_public_id')
    .eq('id', payload.media_id)
    .maybeSingle()

  if (mediaError) {
    console.error('cloudinary-media: media lookup failed', mediaError.message)
    return jsonResponse({ error: 'Failed to locate media item.' }, 500, corsHeaders)
  }

  if (!mediaRow) {
    return jsonResponse({ error: 'Media item not found.' }, 404, corsHeaders)
  }

  if (!mediaRow.cloudinary_public_id.startsWith(CLOUDINARY_FOLDER_PREFIX)) {
    return jsonResponse(
      { error: 'Media public ID is outside the managed shraddha-associates/ folder.' },
      400,
      corsHeaders,
    )
  }

  const allowLocalBypass =
    Deno.env.get('CLOUDINARY_LOCAL_TEST_BYPASS') === 'true' && isLocalSupabaseHost(supabaseUrl)

  let cloudinaryDeleted: 'ok' | 'not found' | 'local_bypass'

  if (allowLocalBypass) {
    cloudinaryDeleted = 'local_bypass'
  } else {
    const timestamp = Math.floor(Date.now() / 1000)
    const destroySignature = await signCloudinaryParams(
      { public_id: mediaRow.cloudinary_public_id, timestamp },
      cloudinaryApiSecret,
    )

    const formData = new FormData()
    formData.append('public_id', mediaRow.cloudinary_public_id)
    formData.append('api_key', cloudinaryApiKey)
    formData.append('timestamp', String(timestamp))
    formData.append('signature', destroySignature)

    let destroyRes: Response
    try {
      destroyRes = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinaryCloudName)}/image/destroy`,
        {
          method: 'POST',
          body: formData,
        },
      )
    } catch (err) {
      console.error(
        'cloudinary-media: Cloudinary destroy network error',
        err instanceof Error ? err.message : String(err),
      )
      return jsonResponse(
        { error: 'Failed to reach Cloudinary to delete remote media asset.' },
        502,
        corsHeaders,
      )
    }

    let destroyJson: { result?: unknown; error?: { message?: unknown } } = {}
    try {
      destroyJson = (await destroyRes.json()) as { result?: unknown; error?: { message?: unknown } }
    } catch {
      destroyJson = {}
    }

    if (!destroyRes.ok) {
      const remoteMessage =
        typeof destroyJson.error?.message === 'string'
          ? destroyJson.error.message
          : `Cloudinary returned HTTP ${String(destroyRes.status)}.`
      return jsonResponse(
        { error: `Failed to delete remote Cloudinary asset: ${remoteMessage}` },
        502,
        corsHeaders,
      )
    }

    if (destroyJson.result !== 'ok' && destroyJson.result !== 'not found') {
      return jsonResponse(
        {
          error: `Cloudinary did not confirm asset deletion (result: ${String(destroyJson.result ?? 'unknown')}).`,
        },
        502,
        corsHeaders,
      )
    }

    cloudinaryDeleted = destroyJson.result
  }

  // Delete via caller-scoped JWT client so Postgres `record_admin_audit()` logs the real acting admin.
  const callerClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  })

  const { error: deleteError } = await callerClient
    .from('property_media')
    .delete()
    .eq('id', payload.media_id)

  if (deleteError) {
    console.error('cloudinary-media: DB media delete failed', deleteError.message)
    return jsonResponse(
      { error: deleteError.message || 'Failed to delete media record from database.' },
      500,
      corsHeaders,
    )
  }

  return jsonResponse(
    {
      deleted_id: payload.media_id,
      cloudinary_deleted: cloudinaryDeleted,
    },
    200,
    corsHeaders,
  )
})
