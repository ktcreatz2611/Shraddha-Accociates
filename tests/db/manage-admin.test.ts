import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { Database } from '@/types/database'

import {
  ensureManageAdminFunction,
  getLocalSupabaseCredentials,
  type LocalSupabaseCredentials,
} from './local-supabase'

function createTypedClient(url: string, key: string): SupabaseClient<Database> {
  return createClient<Database>(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
}

const SEEDED_SUPER_ADMIN_EMAIL = 'nareshkumareldeco@gmail.com'
const SEEDED_SANJAY_PROFILE_ID = '22222222-2222-4222-8222-222222222202'
const SEEDED_RAHUL_PROFILE_ID = '22222222-2222-4222-8222-222222222203'
const SEEDED_NARESH_PROFILE_ID = '22222222-2222-4222-8222-222222222201'
const SEEDED_DEV_PASSWORD = 'DevPartner!2026'

describe('Edge Function: manage-admin', () => {
  let creds: LocalSupabaseCredentials
  let functionUrl: string
  let stopEdgeFn: () => void = () => {
    // No-op until initialized in beforeAll.
  }
  let serviceClient: SupabaseClient<Database>
  let superAdminClient: SupabaseClient<Database>
  let superAdminToken: string

  const createdUserIds: string[] = []

  async function callManageAdmin(
    body: Record<string, unknown>,
    token?: string,
    origin?: string,
  ): Promise<{ status: number; headers: Headers; json: Record<string, unknown> }> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
    if (origin) {
      headers.Origin = origin
    }
    const res = await fetch(functionUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    })
    const json = (await res.json()) as Record<string, unknown>
    return { status: res.status, headers: res.headers, json }
  }

  beforeAll(async () => {
    creds = getLocalSupabaseCredentials()
    const edge = await ensureManageAdminFunction(creds.API_URL)
    functionUrl = edge.functionUrl
    stopEdgeFn = edge.stop

    serviceClient = createTypedClient(creds.API_URL, creds.SERVICE_ROLE_KEY)
    superAdminClient = createTypedClient(creds.API_URL, creds.ANON_KEY)

    const { data, error } = await superAdminClient.auth.signInWithPassword({
      email: SEEDED_SUPER_ADMIN_EMAIL,
      password: SEEDED_DEV_PASSWORD,
    })
    if (error || !data.session.access_token) {
      throw new Error(`Failed to sign in seeded super_admin: ${error ? error.message : 'no session'}`)
    }
    superAdminToken = data.session.access_token
  }, 120_000)

  afterAll(async () => {
    try {
      await serviceClient
        .from('admin_profiles')
        .update({ is_active: true, role: 'super_admin' })
        .in('id', [SEEDED_SANJAY_PROFILE_ID, SEEDED_RAHUL_PROFILE_ID])

      for (const userId of createdUserIds) {
        await serviceClient.auth.admin.deleteUser(userId)
      }
    } finally {
      stopEdgeFn()
    }
  })

  it('allows localhost origins and rejects unconfigured external wildcard origins via CORS', async () => {
    const localPreflight = await fetch(functionUrl, {
      method: 'OPTIONS',
      headers: { Origin: 'http://127.0.0.1:4174' },
    })
    expect(localPreflight.status).toBe(204)
    expect(localPreflight.headers.get('vary')).toContain('Origin')
    // Local Supabase Kong rewrites upstream Access-Control-Allow-Origin to '*';
    // production Edge Function returns the exact allowlisted origin.
    const allowOrigin = localPreflight.headers.get('access-control-allow-origin')
    expect(allowOrigin === 'http://127.0.0.1:4174' || allowOrigin === '*').toBe(true)

    const wildPagesPreflight = await fetch(functionUrl, {
      method: 'OPTIONS',
      headers: { Origin: 'https://random-untrusted.pages.dev' },
    })
    expect(wildPagesPreflight.status).toBe(403)
    expect(await wildPagesPreflight.text()).toBe('Origin not allowed')

    const wildPagesPost = await callManageAdmin(
      { action: 'toggle_active', id: SEEDED_SANJAY_PROFILE_ID, is_active: false },
      superAdminToken,
      'https://random-untrusted.pages.dev',
    )
    expect(wildPagesPost.status).toBe(403)
    expect(String(wildPagesPost.json.error)).toBe('Origin not allowed.')
  })

  it('returns 401 when unauthenticated or given an invalid token', async () => {
    const missing = await callManageAdmin({
      action: 'toggle_active',
      id: SEEDED_SANJAY_PROFILE_ID,
      is_active: false,
    })
    expect(missing.status).toBe(401)

    const invalid = await callManageAdmin(
      {
        action: 'toggle_active',
        id: SEEDED_SANJAY_PROFILE_ID,
        is_active: false,
      },
      'not-a-valid-jwt-token',
    )
    expect(invalid.status).toBe(401)
  })

  it('returns 403 when a partner_admin attempts any manage-admin action', async () => {
    const suffix = `${String(Date.now())}-${Math.random().toString(36).slice(2, 6)}`
    const email = `ef-partner-${suffix}@shraddha.test`
    const password = `StrongPass!${suffix}`

    const created = await callManageAdmin(
      {
        action: 'create_admin',
        full_name: 'Partner RBAC Tester',
        email,
        phones: ['9811009901'],
        role: 'partner_admin',
        password,
      },
      superAdminToken,
    )
    expect(created.status).toBe(201)
    const createdAdmin = created.json.admin as { id: string; user_id: string }
    createdUserIds.push(createdAdmin.user_id)

    const partnerClient = createTypedClient(creds.API_URL, creds.ANON_KEY)
    const { data: partnerAuth, error: partnerSignInErr } =
      await partnerClient.auth.signInWithPassword({ email, password })
    expect(partnerSignInErr).toBeNull()
    const partnerToken = partnerAuth.session?.access_token ?? ''

    const forbiddenCreate = await callManageAdmin(
      {
        action: 'create_admin',
        full_name: 'Illegal Invite',
        email: `illegal-${suffix}@shraddha.test`,
        phones: ['9811009902'],
        role: 'partner_admin',
        password: `StrongPass!${suffix}`,
      },
      partnerToken,
    )
    expect(forbiddenCreate.status).toBe(403)

    const forbiddenUpdate = await callManageAdmin(
      {
        action: 'update_admin',
        id: createdAdmin.id,
        full_name: 'Self Promoted',
        phones: ['9811009901'],
        role: 'super_admin',
      },
      partnerToken,
    )
    expect(forbiddenUpdate.status).toBe(403)

    const forbiddenToggle = await callManageAdmin(
      {
        action: 'toggle_active',
        id: SEEDED_SANJAY_PROFILE_ID,
        is_active: false,
      },
      partnerToken,
    )
    expect(forbiddenToggle.status).toBe(403)
  })

  it('super_admin creates, updates, toggles admins and records REAL actor_name in admin_audit_logs', async () => {
    const suffix = `${String(Date.now())}-${Math.random().toString(36).slice(2, 6)}`
    const email = `ef-lifecycle-${suffix}@shraddha.test`
    const password = `StrongPass!${suffix}`

    // Reject weak password (< 10 chars)
    const weakPw = await callManageAdmin(
      {
        action: 'create_admin',
        full_name: 'Weak PW',
        email: `weak-${suffix}@shraddha.test`,
        phones: ['9811009910'],
        role: 'partner_admin',
        password: 'short',
      },
      superAdminToken,
    )
    expect(weakPw.status).toBe(400)

    // 1. Create admin
    const createRes = await callManageAdmin(
      {
        action: 'create_admin',
        full_name: 'Lifecycle Test Partner',
        email,
        phones: ['9811009911'],
        role: 'partner_admin',
        password,
      },
      superAdminToken,
    )
    expect(createRes.status).toBe(201)
    const createdAdmin = createRes.json.admin as { id: string; user_id: string; role: string }
    createdUserIds.push(createdAdmin.user_id)

    const { data: inviteAudit } = await serviceClient
      .from('admin_audit_logs')
      .select('action, actor_name, actor_email, entity_id')
      .eq('entity_type', 'admin_profiles')
      .eq('entity_id', createdAdmin.id)
      .eq('action', 'ADMIN_INVITE')
      .single()

    expect(inviteAudit?.actor_name).toBe('Naresh Kumar')
    expect(inviteAudit?.actor_email).toBe(SEEDED_SUPER_ADMIN_EMAIL)

    // Duplicate email rejected cleanly with 409
    const dupRes = await callManageAdmin(
      {
        action: 'create_admin',
        full_name: 'Duplicate Attempt',
        email,
        phones: ['9811009912'],
        role: 'partner_admin',
        password,
      },
      superAdminToken,
    )
    expect(dupRes.status).toBe(409)

    // 2. Update admin details & role
    const updateRes = await callManageAdmin(
      {
        action: 'update_admin',
        id: createdAdmin.id,
        full_name: 'Lifecycle Updated Partner',
        phones: ['9811009911', '9811009999'],
        role: 'super_admin',
      },
      superAdminToken,
    )
    expect(updateRes.status).toBe(200)
    expect((updateRes.json.admin as { full_name: string }).full_name).toBe(
      'Lifecycle Updated Partner',
    )

    const { data: updateAudit } = await serviceClient
      .from('admin_audit_logs')
      .select('action, actor_name')
      .eq('entity_type', 'admin_profiles')
      .eq('entity_id', createdAdmin.id)
      .eq('action', 'ADMIN_STATUS_CHANGE')
      .order('created_at', { ascending: false })
      .limit(1)
      .single()
    expect(updateAudit?.actor_name).toBe('Naresh Kumar')

    // 3. Deactivate admin
    const deactRes = await callManageAdmin(
      {
        action: 'toggle_active',
        id: createdAdmin.id,
        is_active: false,
      },
      superAdminToken,
    )
    expect(deactRes.status).toBe(200)
    expect((deactRes.json.admin as { is_active: boolean }).is_active).toBe(false)

    const { data: statusAuditRows } = await serviceClient
      .from('admin_audit_logs')
      .select('action, actor_name, diff')
      .eq('entity_type', 'admin_profiles')
      .eq('entity_id', createdAdmin.id)
      .eq('action', 'ADMIN_STATUS_CHANGE')
      .order('created_at', { ascending: false })
      .limit(1)
    expect(statusAuditRows?.[0]?.actor_name).toBe('Naresh Kumar')

    // 4. Self-deactivation blocked with 400
    const selfDeact = await callManageAdmin(
      {
        action: 'toggle_active',
        id: SEEDED_NARESH_PROFILE_ID,
        is_active: false,
      },
      superAdminToken,
    )
    expect(selfDeact.status).toBe(400)
    expect(String(selfDeact.json.error)).toMatch(/cannot deactivate your own/i)

    // 5. Last active super_admin demotion blocked with 400
    try {
      const { error: deactOthersErr } = await serviceClient
        .from('admin_profiles')
        .update({ is_active: false })
        .in('id', [SEEDED_SANJAY_PROFILE_ID, SEEDED_RAHUL_PROFILE_ID])
      expect(deactOthersErr).toBeNull()

      const lastDemote = await callManageAdmin(
        {
          action: 'update_admin',
          id: SEEDED_NARESH_PROFILE_ID,
          full_name: 'Naresh Kumar',
          phones: ['7838683434'],
          role: 'partner_admin',
        },
        superAdminToken,
      )
      expect(lastDemote.status).toBe(400)
      expect(String(lastDemote.json.error)).toMatch(/last active super admin/i)
    } finally {
      await serviceClient
        .from('admin_profiles')
        .update({ is_active: true })
        .in('id', [SEEDED_SANJAY_PROFILE_ID, SEEDED_RAHUL_PROFILE_ID])
    }
  })
})
