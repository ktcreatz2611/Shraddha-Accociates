import { createClient } from 'npm:@supabase/supabase-js@2'
import { z } from 'npm:zod@3'

const LOCAL_ORIGIN_PATTERN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/

const phoneEntrySchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9\s-]{10,15}$/, 'Each phone number must be 10–15 digits.')

const roleSchema = z.enum(['super_admin', 'partner_admin'])

const createAdminSchema = z.object({
  action: z.literal('create_admin'),
  full_name: z.string().trim().min(2, 'Full name is required.').max(100),
  email: z.string().trim().email('Valid email address is required.').toLowerCase(),
  phones: z.array(phoneEntrySchema).min(1, 'At least one phone number is required.').max(5),
  role: roleSchema,
  password: z.string().min(10, 'Password must be at least 10 characters.').max(128),
})

const updateAdminSchema = z.object({
  action: z.literal('update_admin'),
  id: z.string().uuid('Valid admin profile ID is required.'),
  full_name: z.string().trim().min(2, 'Full name is required.').max(100),
  phones: z.array(phoneEntrySchema).min(1, 'At least one phone number is required.').max(5),
  role: roleSchema,
})

const toggleActiveSchema = z.object({
  action: z.literal('toggle_active'),
  id: z.string().uuid('Valid admin profile ID is required.'),
  is_active: z.boolean(),
})

const requestSchema = z.discriminatedUnion('action', [
  createAdminSchema,
  updateAdminSchema,
  toggleActiveSchema,
])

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

function isLastSuperAdminError(message: string): boolean {
  return message.toLowerCase().includes('last active super_admin')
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

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    console.error('manage-admin: missing required Supabase environment variables')
    return jsonResponse({ error: 'Server configuration error.' }, 500, corsHeaders)
  }

  const token = extractBearerToken(req)
  if (!token) {
    return jsonResponse({ error: 'Authentication required.' }, 401, corsHeaders)
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })

  // Strictly verify the Bearer JWT with Supabase Auth (never trust an unverified decoded JWT).
  const { data: userData, error: userError } = await serviceClient.auth.getUser(token)
  if (userError || !userData.user) {
    return jsonResponse({ error: 'Invalid or expired authentication token.' }, 401, corsHeaders)
  }

  // Verify the caller is an active super_admin in public.admin_profiles.
  const { data: callerProfile, error: callerError } = await serviceClient
    .from('admin_profiles')
    .select('id, role, is_active')
    .eq('user_id', userData.user.id)
    .maybeSingle()

  if (callerError) {
    console.error('manage-admin: failed to verify caller profile', callerError.message)
    return jsonResponse({ error: 'Failed to verify administrator permissions.' }, 500, corsHeaders)
  }

  if (!callerProfile || !callerProfile.is_active || callerProfile.role !== 'super_admin') {
    return jsonResponse(
      { error: 'Forbidden: active Super Admin permissions are required.' },
      403,
      corsHeaders,
    )
  }

  // Parse and strictly validate JSON payload with Zod.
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

  // Caller-scoped JWT client so Postgres RLS & `record_admin_audit()` see the REAL acting super_admin.
  const callerClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  })

  if (payload.action === 'create_admin') {
    // Fail fast if email already exists in admin_profiles before creating an auth user.
    const { data: existingProfile } = await serviceClient
      .from('admin_profiles')
      .select('id')
      .eq('email', payload.email)
      .maybeSingle()

    if (existingProfile) {
      return jsonResponse(
        { error: 'An admin account with this email address already exists.' },
        409,
        corsHeaders,
      )
    }

    const { data: createdAuth, error: createAuthError } = await serviceClient.auth.admin.createUser(
      {
        email: payload.email,
        password: payload.password,
        email_confirm: true,
        user_metadata: { full_name: payload.full_name },
      },
    )

    if (createAuthError || !createdAuth.user) {
      const msg = createAuthError?.message ?? 'Failed to create authentication user.'
      const status = msg.toLowerCase().includes('already') ? 409 : 400
      return jsonResponse({ error: msg }, status, corsHeaders)
    }

    const newUserId = createdAuth.user.id

    const { data: insertedProfile, error: insertError } = await callerClient
      .from('admin_profiles')
      .insert({
        user_id: newUserId,
        full_name: payload.full_name,
        email: payload.email,
        phones: payload.phones,
        role: payload.role,
        is_active: true,
        created_by: callerProfile.id,
      })
      .select(
        'id, user_id, full_name, email, phones, role, is_active, created_by, created_at, updated_at',
      )
      .single()

    if (insertError) {
      // Roll back the created Auth user so no orphaned auth account remains.
      const { error: rollbackError } = await serviceClient.auth.admin.deleteUser(newUserId)
      if (rollbackError) {
        console.error('manage-admin: rollback deleteUser failed', rollbackError.message)
      }
      const status = insertError.code === '23505' ? 409 : 400
      return jsonResponse(
        {
          error:
            insertError.code === '23505'
              ? 'An admin profile with this email address already exists.'
              : 'Failed to create admin profile. The account creation was rolled back.',
        },
        status,
        corsHeaders,
      )
    }

    return jsonResponse({ admin: insertedProfile }, 201, corsHeaders)
  }

  if (payload.action === 'update_admin') {
    const { data: targetProfile, error: targetError } = await serviceClient
      .from('admin_profiles')
      .select('id')
      .eq('id', payload.id)
      .maybeSingle()

    if (targetError) {
      return jsonResponse({ error: 'Failed to locate admin profile.' }, 500, corsHeaders)
    }
    if (!targetProfile) {
      return jsonResponse({ error: 'Admin profile not found.' }, 404, corsHeaders)
    }

    const { data: updatedProfile, error: updateError } = await callerClient
      .from('admin_profiles')
      .update({
        full_name: payload.full_name,
        phones: payload.phones,
        role: payload.role,
      })
      .eq('id', payload.id)
      .select(
        'id, user_id, full_name, email, phones, role, is_active, created_by, created_at, updated_at',
      )
      .single()

    if (updateError) {
      if (isLastSuperAdminError(updateError.message)) {
        return jsonResponse(
          { error: 'Cannot demote the last active Super Admin.' },
          400,
          corsHeaders,
        )
      }
      return jsonResponse({ error: updateError.message }, 400, corsHeaders)
    }

    return jsonResponse({ admin: updatedProfile }, 200, corsHeaders)
  }

  // payload.action === 'toggle_active'
  if (payload.id === callerProfile.id && !payload.is_active) {
    return jsonResponse({ error: 'You cannot deactivate your own account.' }, 400, corsHeaders)
  }

  const { data: targetProfile, error: targetError } = await serviceClient
    .from('admin_profiles')
    .select('id')
    .eq('id', payload.id)
    .maybeSingle()

  if (targetError) {
    return jsonResponse({ error: 'Failed to locate admin profile.' }, 500, corsHeaders)
  }
  if (!targetProfile) {
    return jsonResponse({ error: 'Admin profile not found.' }, 404, corsHeaders)
  }

  const { data: toggledProfile, error: toggleError } = await callerClient
    .from('admin_profiles')
    .update({ is_active: payload.is_active })
    .eq('id', payload.id)
    .select(
      'id, user_id, full_name, email, phones, role, is_active, created_by, created_at, updated_at',
    )
    .single()

  if (toggleError) {
    if (isLastSuperAdminError(toggleError.message)) {
      return jsonResponse(
        { error: 'Cannot deactivate the last active Super Admin.' },
        400,
        corsHeaders,
      )
    }
    return jsonResponse({ error: toggleError.message }, 400, corsHeaders)
  }

  return jsonResponse({ admin: toggledProfile }, 200, corsHeaders)
})
