import { createHash } from 'node:crypto'

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { Database } from '@/types/database'

import {
  ensureLocalEdgeFunctions,
  getLocalSupabaseCredentials,
  LOCAL_TEST_CLOUDINARY,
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

function sha1Hex(input: string): string {
  return createHash('sha1').update(input, 'utf8').digest('hex')
}

const SUPER_ADMIN_EMAIL = 'nareshkumareldeco@gmail.com'
const SANJAY_EMAIL = 'spsanjaygaur@gmail.com'
const DEV_PASSWORD = 'DevPartner!2026'
const SEEDED_RES_PROPERTY_ID = '33333333-3333-4333-8333-333333333301'
const SEEDED_LEGACY_MEDIA_ID = '44444444-4444-4444-8444-444444444401'

describe('Edge Function: cloudinary-media & Property Audit Triggers', () => {
  let creds: LocalSupabaseCredentials
  let cloudinaryUrl: string
  let manageAdminUrl: string
  let stopEdgeFn: () => void = () => {
    // No-op until initialized in beforeAll.
  }

  let serviceClient: SupabaseClient<Database>
  let superAdminClient: SupabaseClient<Database>
  let sanjayClient: SupabaseClient<Database>
  let superAdminToken: string
  let sanjayToken: string
  let sanjayProfileId: string

  const createdUserIds: string[] = []
  const createdPropertyIds: string[] = []

  async function callCloudinaryMedia(
    body: Record<string, unknown>,
    token?: string,
    origin?: string,
  ): Promise<{ status: number; headers: Headers; json: Record<string, unknown> }> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }
    if (token) headers.Authorization = `Bearer ${token}`
    if (origin) headers.Origin = origin

    const res = await fetch(cloudinaryUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    })
    const json = (await res.json()) as Record<string, unknown>
    return { status: res.status, headers: res.headers, json }
  }

  beforeAll(async () => {
    creds = getLocalSupabaseCredentials()
    const edge = await ensureLocalEdgeFunctions(creds.API_URL)
    cloudinaryUrl = edge.cloudinaryMediaUrl
    manageAdminUrl = edge.manageAdminUrl
    stopEdgeFn = edge.stop

    serviceClient = createTypedClient(creds.API_URL, creds.SERVICE_ROLE_KEY)
    superAdminClient = createTypedClient(creds.API_URL, creds.ANON_KEY)
    sanjayClient = createTypedClient(creds.API_URL, creds.ANON_KEY)

    const { data: superAuth, error: superErr } = await superAdminClient.auth.signInWithPassword({
      email: SUPER_ADMIN_EMAIL,
      password: DEV_PASSWORD,
    })
    if (superErr || !superAuth.session.access_token) {
      throw new Error(`Super admin login failed: ${superErr?.message ?? 'missing token'}`)
    }
    superAdminToken = superAuth.session.access_token

    const { data: sanjayAuth, error: sanjayErr } = await sanjayClient.auth.signInWithPassword({
      email: SANJAY_EMAIL,
      password: DEV_PASSWORD,
    })
    if (sanjayErr || !sanjayAuth.session.access_token) {
      throw new Error(`Sanjay login failed: ${sanjayErr?.message ?? 'missing token'}`)
    }
    sanjayToken = sanjayAuth.session.access_token

    const { data: sanjayProfile } = await serviceClient
      .from('admin_profiles')
      .select('id')
      .eq('email', SANJAY_EMAIL)
      .single()
    if (!sanjayProfile?.id) {
      throw new Error('Seeded Sanjay Singh profile not found.')
    }
    sanjayProfileId = sanjayProfile.id
  }, 120_000)

  afterAll(async () => {
    try {
      for (const propId of createdPropertyIds) {
        await serviceClient.from('properties').delete().eq('id', propId)
      }
      for (const userId of createdUserIds) {
        await serviceClient.auth.admin.deleteUser(userId)
      }
    } finally {
      stopEdgeFn()
    }
  })

  it('rejects unauthenticated requests (401) and disallowed origins (403)', async () => {
    const missingAuth = await callCloudinaryMedia({
      action: 'sign_upload',
      property_id: SEEDED_RES_PROPERTY_ID,
      media_type: 'photo',
    })
    expect(missingAuth.status).toBe(401)

    const badToken = await callCloudinaryMedia(
      {
        action: 'sign_upload',
        property_id: SEEDED_RES_PROPERTY_ID,
        media_type: 'photo',
      },
      'invalid-token',
    )
    expect(badToken.status).toBe(401)

    const badOrigin = await callCloudinaryMedia(
      {
        action: 'sign_upload',
        property_id: SEEDED_RES_PROPERTY_ID,
        media_type: 'photo',
      },
      superAdminToken,
      'https://untrusted.pages.dev',
    )
    expect(badOrigin.status).toBe(403)
  })

  it('rejects deactivated admin (403) and allows active partner_admin + super_admin valid SHA-1 sign_upload', async () => {
    const suffix = `${String(Date.now())}-${Math.random().toString(36).slice(2, 6)}`
    const email = `media-partner-${suffix}@shraddha.test`
    const password = `MediaPass!${suffix}`

    // Create active partner_admin via manage-admin
    const createRes = await fetch(manageAdminUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        action: 'create_admin',
        full_name: 'Media Test Partner',
        email,
        phones: ['9811008811'],
        role: 'partner_admin',
        password,
      }),
    })
    expect(createRes.status).toBe(201)
    const createJson = (await createRes.json()) as { admin: { id: string; user_id: string } }
    createdUserIds.push(createJson.admin.user_id)

    const partnerClient = createTypedClient(creds.API_URL, creds.ANON_KEY)
    const { data: partnerAuth } = await partnerClient.auth.signInWithPassword({ email, password })
    const partnerToken = partnerAuth.session?.access_token ?? ''

    // Active partner_admin receives valid SHA-1 signature
    const partnerSign = await callCloudinaryMedia(
      {
        action: 'sign_upload',
        property_id: SEEDED_RES_PROPERTY_ID,
        media_type: 'photo',
      },
      partnerToken,
    )
    expect(partnerSign.status).toBe(200)
    const partnerExpectedFolder = `shraddha-associates/${SEEDED_RES_PROPERTY_ID}`
    expect(partnerSign.json.folder).toBe(partnerExpectedFolder)
    expect(partnerSign.json.api_key).toBe(LOCAL_TEST_CLOUDINARY.apiKey)
    expect(partnerSign.json.cloud_name).toBe(LOCAL_TEST_CLOUDINARY.cloudName)
    expect(partnerSign.json.signature).toBe(
      sha1Hex(
        `folder=${partnerExpectedFolder}&timestamp=${String(partnerSign.json.timestamp)}${LOCAL_TEST_CLOUDINARY.apiSecret}`,
      ),
    )

    // Active super_admin receives valid SHA-1 signature for panorama_360
    const superSign = await callCloudinaryMedia(
      {
        action: 'sign_upload',
        property_id: SEEDED_RES_PROPERTY_ID,
        media_type: 'panorama_360',
      },
      superAdminToken,
    )
    expect(superSign.status).toBe(200)
    expect(superSign.json.signature).toBe(
      sha1Hex(
        `folder=${partnerExpectedFolder}&timestamp=${String(superSign.json.timestamp)}${LOCAL_TEST_CLOUDINARY.apiSecret}`,
      ),
    )

    // Reject delete_media for legacy seed outside shraddha-associates/ prefix
    const badPrefixDelete = await callCloudinaryMedia(
      { action: 'delete_media', media_id: SEEDED_LEGACY_MEDIA_ID },
      superAdminToken,
    )
    expect(badPrefixDelete.status).toBe(400)

    // Deactivate partner_admin -> immediately gets 403 on cloudinary-media
    const deactRes = await fetch(manageAdminUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        action: 'toggle_active',
        id: createJson.admin.id,
        is_active: false,
      }),
    })
    expect(deactRes.status).toBe(200)

    const deactivatedSign = await callCloudinaryMedia(
      {
        action: 'sign_upload',
        property_id: SEEDED_RES_PROPERTY_ID,
        media_type: 'photo',
      },
      partnerToken,
    )
    expect(deactivatedSign.status).toBe(403)
  })

  it('logs CREATE, UPDATE, MEDIA_UPLOAD, MEDIA_DELETE, and DELETE with real actor_name and diff in admin_audit_logs', async () => {
    const slug = `db-audit-test-${String(Date.now())}`

    // 1. CREATE property as Sanjay Singh
    const { data: createdProp, error: createErr } = await sanjayClient
      .from('properties')
      .insert({
        slug,
        title: 'Audit Test 3BHK — Alpha-1',
        transaction_type: 'sale',
        category: 'residential',
        status: 'draft',
        price_inr: 9_500_000,
        area_sqft: 1550,
        bedrooms: 3,
        bathrooms: 3,
        floor_number: 4,
        total_floors: 12,
        facing: 'East',
        sector_location: 'Alpha-1',
        address: 'Block A, Alpha-1, Greater Noida',
        amenities: ['Lift Access'],
        description: 'Automated audit verification listing.',
        three_d_config: {
          tower_floors: 12,
          highlighted_floor: 4,
          unit_layout_preset: '3bhk',
        },
        assigned_partner_id: sanjayProfileId,
        created_by: sanjayProfileId,
        updated_by: sanjayProfileId,
      })
      .select('id')
      .single()

    expect(createErr).toBeNull()
    const propId = createdProp?.id ?? ''
    createdPropertyIds.push(propId)

    // 2. UPDATE property price as Sanjay Singh
    const { error: updateErr } = await sanjayClient
      .from('properties')
      .update({ price_inr: 10_200_000, status: 'available' })
      .eq('id', propId)
    expect(updateErr).toBeNull()

    // 3. MEDIA_UPLOAD insert as Sanjay Singh
    const publicId = `shraddha-associates/${propId}/test-living-room`
    const { data: insertedMedia, error: mediaErr } = await sanjayClient
      .from('property_media')
      .insert({
        property_id: propId,
        media_type: 'photo',
        cloudinary_public_id: publicId,
        secure_url: `https://res.cloudinary.com/${LOCAL_TEST_CLOUDINARY.cloudName}/image/upload/v1/${publicId}.webp`,
        caption: 'Living room test',
        sort_order: 0,
        is_cover: true,
        uploaded_by: sanjayProfileId,
      })
      .select('id')
      .single()
    expect(mediaErr).toBeNull()
    const mediaId = insertedMedia?.id ?? ''

    // 4. MEDIA_DELETE via cloudinary-media Edge Function (caller-scoped JWT client)
    const deleteMediaRes = await callCloudinaryMedia(
      { action: 'delete_media', media_id: mediaId },
      sanjayToken,
    )
    expect(deleteMediaRes.status).toBe(200)
    expect(deleteMediaRes.json.deleted_id).toBe(mediaId)
    expect(deleteMediaRes.json.cloudinary_deleted).toBe('local_bypass')

    // 5. DELETE property as Sanjay Singh
    const { error: deletePropErr } = await sanjayClient
      .from('properties')
      .delete()
      .eq('id', propId)
    expect(deletePropErr).toBeNull()

    // Verify all 5 audit rows exist with real actor_name = 'Sanjay Singh' and structured JSON diff
    const { data: propAudits } = await serviceClient
      .from('admin_audit_logs')
      .select('action, actor_name, actor_email, diff')
      .eq('entity_id', propId)
      .order('created_at', { ascending: true })

    expect(propAudits?.map((r) => r.action)).toEqual(['CREATE', 'UPDATE', 'DELETE'])
    for (const row of propAudits ?? []) {
      expect(row.actor_name).toBe('Sanjay Singh')
      expect(row.actor_email).toBe(SANJAY_EMAIL)
      expect(row.diff).toBeTruthy()
    }
    const updateDiff = propAudits?.[1]?.diff as {
      before?: { price_inr?: number }
      after?: { price_inr?: number }
      changed_fields?: string[]
    }
    expect(updateDiff.before?.price_inr).toBe(9_500_000)
    expect(updateDiff.after?.price_inr).toBe(10_200_000)
    expect(updateDiff.changed_fields).toContain('price_inr')

    const { data: mediaAudits } = await serviceClient
      .from('admin_audit_logs')
      .select('action, actor_name, actor_email, diff')
      .eq('entity_id', mediaId)
      .order('created_at', { ascending: true })

    expect(mediaAudits?.map((r) => r.action)).toEqual(['MEDIA_UPLOAD', 'MEDIA_DELETE'])
    for (const row of mediaAudits ?? []) {
      expect(row.actor_name).toBe('Sanjay Singh')
      expect(row.actor_email).toBe(SANJAY_EMAIL)
    }
  })
})
