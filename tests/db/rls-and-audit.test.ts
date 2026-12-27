import { execFileSync } from 'node:child_process'

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { Database } from '@/types/database'

interface LocalSupabaseCredentials {
  API_URL: string
  ANON_KEY: string
  SERVICE_ROLE_KEY: string
}

function getLocalSupabaseCredentials(): LocalSupabaseCredentials {
  const isWin = process.platform === 'win32'
  const cmd = isWin ? (process.env.ComSpec ?? 'cmd.exe') : 'pnpm'
  const args = isWin
    ? ['/c', 'pnpm', 'dlx', 'supabase', 'status', '-o', 'json']
    : ['dlx', 'supabase', 'status', '-o', 'json']

  const raw = execFileSync(cmd, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('Could not parse JSON output from `supabase status -o json`. Is local Supabase running?')
  }

  const parsed = JSON.parse(raw.slice(start, end + 1)) as Partial<LocalSupabaseCredentials>
  if (!parsed.API_URL || !parsed.ANON_KEY || !parsed.SERVICE_ROLE_KEY) {
    throw new Error('Missing API_URL, ANON_KEY, or SERVICE_ROLE_KEY from local `supabase status`.')
  }

  return {
    API_URL: parsed.API_URL,
    ANON_KEY: parsed.ANON_KEY,
    SERVICE_ROLE_KEY: parsed.SERVICE_ROLE_KEY,
  }
}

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
const SEEDED_DRAFT_PROPERTY_ID = '33333333-3333-4333-8333-333333333304'
const SEEDED_DEV_PASSWORD = 'DevPartner!2026'

describe('Supabase Schema, Strict RLS & Immutable Audit Triggers', () => {
  let creds: LocalSupabaseCredentials
  let serviceClient: SupabaseClient<Database>
  let anonClient: SupabaseClient<Database>
  let superAdminClient: SupabaseClient<Database>

  const createdUserIds: string[] = []
  const createdPropertyIds: string[] = []
  const createdInquiryIds: string[] = []
  const createdAlertIds: string[] = []

  beforeAll(async () => {
    creds = getLocalSupabaseCredentials()
    serviceClient = createTypedClient(creds.API_URL, creds.SERVICE_ROLE_KEY)
    anonClient = createTypedClient(creds.API_URL, creds.ANON_KEY)
    superAdminClient = createTypedClient(creds.API_URL, creds.ANON_KEY)

    const { error } = await superAdminClient.auth.signInWithPassword({
      email: SEEDED_SUPER_ADMIN_EMAIL,
      password: SEEDED_DEV_PASSWORD,
    })
    if (error) {
      throw new Error(`Failed to sign in seeded super_admin: ${error.message}`)
    }
  })

  afterAll(async () => {
    // Restore seeded super_admins in case a test modified them
    await serviceClient
      .from('admin_profiles')
      .update({ is_active: true, role: 'super_admin' })
      .in('id', [SEEDED_SANJAY_PROFILE_ID, SEEDED_RAHUL_PROFILE_ID])

    for (const propertyId of createdPropertyIds) {
      await serviceClient.from('properties').delete().eq('id', propertyId)
    }
    for (const inquiryId of createdInquiryIds) {
      await serviceClient.from('inquiries').delete().eq('id', inquiryId)
    }
    for (const alertId of createdAlertIds) {
      await serviceClient.from('property_alerts').delete().eq('id', alertId)
    }
    for (const userId of createdUserIds) {
      await serviceClient.auth.admin.deleteUser(userId)
    }
  })

  async function createEphemeralPartner(options: {
    emailPrefix: string
    fullName: string
    role: 'super_admin' | 'partner_admin'
    isActive?: boolean
    createProfile?: boolean
  }) {
    const suffix = `${String(Date.now())}-${Math.random().toString(36).slice(2, 8)}`
    const email = `${options.emailPrefix}-${suffix}@shraddha.test`
    const password = `TestPass!${suffix}`

    const { data: userData, error: userErr } = await serviceClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })
    if (userErr) {
      throw new Error(`Failed to create test auth user: ${userErr.message}`)
    }
    const userId = userData.user.id
    createdUserIds.push(userId)

    let profileId: string | null = null
    if (options.createProfile !== false) {
      const { data: profileData, error: profileErr } = await serviceClient
        .from('admin_profiles')
        .insert({
          user_id: userId,
          full_name: options.fullName,
          email,
          phones: ['9999000011'],
          role: options.role,
          is_active: options.isActive ?? true,
        })
        .select('id')
        .single()

      if (profileErr) {
        throw new Error(`Failed to create test admin_profile: ${profileErr.message}`)
      }
      profileId = profileData.id
    }

    const client = createTypedClient(creds.API_URL, creds.ANON_KEY)
    const { error: signInErr } = await client.auth.signInWithPassword({ email, password })
    if (signInErr) {
      throw new Error(`Failed to sign in ephemeral user: ${signInErr.message}`)
    }

    return { userId, profileId, email, password, client }
  }

  it('anon can read published properties and public_partner_contacts, but cannot read drafts or private tables', async () => {
    const { data: publishedProps, error: propsErr } = await anonClient
      .from('properties')
      .select('id, slug, status')

    expect(propsErr).toBeNull()
    expect(publishedProps).not.toBeNull()
    expect(publishedProps?.length).toBeGreaterThanOrEqual(3)
    expect(publishedProps?.some((p) => p.status === 'draft')).toBe(false)
    expect(publishedProps?.some((p) => p.id === SEEDED_DRAFT_PROPERTY_ID)).toBe(false)

    const { data: draftCheck } = await anonClient
      .from('properties')
      .select('id')
      .eq('id', SEEDED_DRAFT_PROPERTY_ID)
    expect(draftCheck).toEqual([])

    const { data: mediaList, error: mediaErr } = await anonClient
      .from('property_media')
      .select('id, property_id')
    expect(mediaErr).toBeNull()
    expect(mediaList?.some((m) => m.property_id === SEEDED_DRAFT_PROPERTY_ID)).toBe(false)

    const { data: partnerContacts, error: contactsErr } = await anonClient
      .from('public_partner_contacts')
      .select('id, full_name, phones, email')
    expect(contactsErr).toBeNull()
    expect(partnerContacts?.length).toBeGreaterThanOrEqual(3)
    const firstContact = partnerContacts?.[0]
    expect(firstContact).toBeDefined()
    if (firstContact) {
      expect(Object.keys(firstContact).sort()).toEqual(['email', 'full_name', 'id', 'phones'])
    }

    const { error: profilesErr } = await anonClient.from('admin_profiles').select('id')
    expect(profilesErr).not.toBeNull()

    const { error: inquiriesErr } = await anonClient.from('inquiries').select('id')
    expect(inquiriesErr).not.toBeNull()

    const { error: alertsErr } = await anonClient.from('property_alerts').select('id')
    expect(alertsErr).not.toBeNull()

    const { error: auditErr } = await anonClient.from('admin_audit_logs').select('id')
    expect(auditErr).not.toBeNull()
  })

  it('anon can fetch a published property by slug with ordered media and public_partner_contacts, while draft slug returns zero rows', async () => {
    const publishedSlug = 'alpha-1-sunlit-3bhk-apartment'
    const draftSlug = 'gamma-2-upcoming-villa-draft'

    const { data: publishedRow, error: pubErr } = await anonClient
      .from('properties')
      .select('id, slug, status, assigned_partner_id')
      .eq('slug', publishedSlug)
      .neq('status', 'draft')
      .maybeSingle()

    expect(pubErr).toBeNull()
    expect(publishedRow?.slug).toBe(publishedSlug)
    expect(publishedRow?.assigned_partner_id).toBeTruthy()

    const { data: mediaRows, error: mediaErr } = await anonClient
      .from('property_media')
      .select('id, property_id, sort_order, secure_url')
      .eq('property_id', publishedRow?.id ?? '')
      .order('sort_order', { ascending: true })

    expect(mediaErr).toBeNull()
    expect((mediaRows ?? []).length).toBeGreaterThanOrEqual(1)

    const { data: partnerRow, error: partnerErr } = await anonClient
      .from('public_partner_contacts')
      .select('id, full_name, phones, email')
      .eq('id', publishedRow?.assigned_partner_id ?? '')
      .maybeSingle()

    expect(partnerErr).toBeNull()
    expect(partnerRow?.full_name).toBe('Naresh Kumar')
    expect(partnerRow?.phones).toContain('7838683434')

    const { data: draftRows, error: draftErr } = await anonClient
      .from('properties')
      .select('id, slug')
      .eq('slug', draftSlug)

    expect(draftErr).toBeNull()
    expect(draftRows).toEqual([])
  })

  it('anon cannot mutate properties or property_media, but can insert inquiries and property_alerts without creating inquiry audit rows', async () => {
    const { error: insertPropErr } = await anonClient.from('properties').insert({
      slug: `anon-blocked-${String(Date.now())}`,
      title: 'Unauthorized Listing',
      transaction_type: 'sale',
      category: 'residential',
      price_inr: 5000000,
      area_sqft: 1200,
      sector_location: 'Alpha-1',
      address: 'Blocked Street',
    })
    expect(insertPropErr).not.toBeNull()

    const { error: insertMediaErr } = await anonClient.from('property_media').insert({
      property_id: '33333333-3333-4333-8333-333333333301',
      media_type: 'photo',
      cloudinary_public_id: 'anon/blocked',
      secure_url: 'https://example.com/blocked.webp',
    })
    expect(insertMediaErr).not.toBeNull()

    const clientName = `Public Lead ${String(Date.now())}`
    const { error: inquiryInsertErr } = await anonClient.from('inquiries').insert({
      property_id: '33333333-3333-4333-8333-333333333301',
      client_name: clientName,
      client_phone: '9811112233',
      client_email: 'lead@example.com',
      inquiry_type: 'callback',
      message: 'Please call back regarding Alpha-1 3BHK.',
    })
    expect(inquiryInsertErr).toBeNull()

    // Locate created inquiry as super_admin for cleanup & verify no audit row was logged for anon INSERT
    const { data: inquiryRow } = await superAdminClient
      .from('inquiries')
      .select('id')
      .eq('client_name', clientName)
      .single()
    expect(inquiryRow?.id).toBeTruthy()
    if (inquiryRow?.id) {
      createdInquiryIds.push(inquiryRow.id)

      const { data: anonAuditRows } = await superAdminClient
        .from('admin_audit_logs')
        .select('id')
        .eq('entity_type', 'inquiries')
        .eq('entity_id', inquiryRow.id)
      expect(anonAuditRows).toEqual([])
    }

    // Anon cannot forge internal_notes or closed status on inquiry insert
    const { error: forgedInquiryErr } = await anonClient.from('inquiries').insert({
      client_name: 'Forged Lead',
      client_phone: '9811112234',
      inquiry_type: 'general',
      status: 'closed',
      internal_notes: 'Spoofed note',
    })
    expect(forgedInquiryErr).not.toBeNull()

    const alertEmail = `buyer-${String(Date.now())}@example.com`
    const { error: alertInsertErr } = await anonClient.from('property_alerts').insert({
      client_name: 'Alert Subscriber',
      client_email: alertEmail,
      category: 'residential',
      transaction_type: 'sale',
      max_price_inr: 15000000,
      min_bedrooms: 3,
      sector_location: 'Alpha-1',
    })
    expect(alertInsertErr).toBeNull()

    const { data: alertRow } = await superAdminClient
      .from('property_alerts')
      .select('id')
      .eq('client_email', alertEmail)
      .single()
    if (alertRow?.id) createdAlertIds.push(alertRow.id)
  })

  it('active admin CRUD on properties, property_media, and inquiries writes accurate immutable audit logs', async () => {
    const slug = `audit-test-flat-${String(Date.now())}`
    const { data: createdProp, error: createErr } = await superAdminClient
      .from('properties')
      .insert({
        slug,
        title: 'Audit Test 2BHK Flat',
        transaction_type: 'sale',
        category: 'residential',
        status: 'draft',
        price_inr: 7500000,
        area_sqft: 1150,
        bedrooms: 2,
        bathrooms: 2,
        sector_location: 'Beta-1',
        address: 'Plot 12, Beta-1, Greater Noida',
      })
      .select('id, title')
      .single()

    expect(createErr).toBeNull()
    expect(createdProp?.id).toBeTruthy()
    const propId = createdProp?.id ?? ''
    createdPropertyIds.push(propId)

    const { data: createAudit } = await superAdminClient
      .from('admin_audit_logs')
      .select('action, actor_name, actor_email, entity_type, entity_label, diff')
      .eq('entity_type', 'properties')
      .eq('entity_id', propId)
      .eq('action', 'CREATE')
      .single()

    expect(createAudit?.actor_name).toBe('Naresh Kumar')
    expect(createAudit?.actor_email).toBe(SEEDED_SUPER_ADMIN_EMAIL)
    expect(createAudit?.entity_label).toBe('Audit Test 2BHK Flat')
    expect(createAudit?.diff).toMatchObject({
      before: null,
    })

    // Update property
    const { error: updateErr } = await superAdminClient
      .from('properties')
      .update({ price_inr: 7900000, status: 'available' })
      .eq('id', propId)
    expect(updateErr).toBeNull()

    const { data: updateAudit } = await superAdminClient
      .from('admin_audit_logs')
      .select('action, diff')
      .eq('entity_type', 'properties')
      .eq('entity_id', propId)
      .eq('action', 'UPDATE')
      .single()

    const updateDiff = updateAudit?.diff as {
      before?: { price_inr?: number }
      after?: { price_inr?: number }
      changed_fields?: string[]
    } | null
    expect(updateDiff?.before?.price_inr).toBe(7500000)
    expect(updateDiff?.after?.price_inr).toBe(7900000)
    expect(updateDiff?.changed_fields).toContain('price_inr')
    expect(updateDiff?.changed_fields).toContain('status')

    // Upload media
    const { data: mediaRow, error: mediaErr } = await superAdminClient
      .from('property_media')
      .insert({
        property_id: propId,
        media_type: 'photo',
        cloudinary_public_id: `shraddha-test/${slug}-1`,
        secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg',
        caption: 'Balcony View',
        sort_order: 0,
        is_cover: true,
      })
      .select('id')
      .single()
    expect(mediaErr).toBeNull()
    const mediaId = mediaRow?.id ?? ''

    const { data: mediaUploadAudit } = await superAdminClient
      .from('admin_audit_logs')
      .select('action, entity_label')
      .eq('entity_type', 'property_media')
      .eq('entity_id', mediaId)
      .eq('action', 'MEDIA_UPLOAD')
      .single()
    expect(mediaUploadAudit?.entity_label).toBe('Balcony View')

    // Delete property -> ON DELETE CASCADE deletes mediaRow and logs BOTH MEDIA_DELETE and DELETE cleanly
    const { error: deleteErr } = await superAdminClient.from('properties').delete().eq('id', propId)
    expect(deleteErr).toBeNull()

    const { data: mediaDeleteAudit } = await superAdminClient
      .from('admin_audit_logs')
      .select('action, entity_id')
      .eq('entity_type', 'property_media')
      .eq('entity_id', mediaId)
      .eq('action', 'MEDIA_DELETE')
      .single()
    expect(mediaDeleteAudit?.entity_id).toBe(mediaId)

    const { data: propDeleteAudit } = await superAdminClient
      .from('admin_audit_logs')
      .select('action, entity_id')
      .eq('entity_type', 'properties')
      .eq('entity_id', propId)
      .eq('action', 'DELETE')
      .single()
    expect(propDeleteAudit?.entity_id).toBe(propId)

    // Inquiry status update audit
    const { data: inq, error: inqCreateErr } = await serviceClient
      .from('inquiries')
      .insert({
        client_name: 'Audit Inquiry Client',
        client_phone: '9876543210',
        inquiry_type: 'site_visit',
      })
      .select('id')
      .single()
    expect(inqCreateErr).toBeNull()
    if (inq?.id) {
      createdInquiryIds.push(inq.id)
      const { error: inqUpdErr } = await superAdminClient
        .from('inquiries')
        .update({ status: 'contacted', internal_notes: 'Called buyer at 11am' })
        .eq('id', inq.id)
      expect(inqUpdErr).toBeNull()

      const { data: inqAudit } = await superAdminClient
        .from('admin_audit_logs')
        .select('action, actor_name')
        .eq('entity_type', 'inquiries')
        .eq('entity_id', inq.id)
        .eq('action', 'INQUIRY_STATUS')
        .single()
      expect(inqAudit?.actor_name).toBe('Naresh Kumar')
    }
  })

  it('deactivated admin is immediately blocked at the DB level from reading CRM data or mutating properties/media', async () => {
    const partner = await createEphemeralPartner({
      emailPrefix: 'deact-partner',
      fullName: 'Temporary Partner',
      role: 'partner_admin',
    })

    // Active partner can create a property and read audit logs
    const { data: activeProp, error: activeCreateErr } = await partner.client
      .from('properties')
      .insert({
        slug: `partner-prop-${String(Date.now())}`,
        title: 'Partner Created Listing',
        transaction_type: 'rent',
        category: 'commercial',
        status: 'draft',
        price_inr: 32000,
        area_sqft: 600,
        sector_location: 'Alpha-1',
        address: 'MSX Tower-2',
      })
      .select('id')
      .single()

    expect(activeCreateErr).toBeNull()
    if (activeProp?.id) createdPropertyIds.push(activeProp.id)

    const { data: activeAuditRead, error: activeAuditErr } = await partner.client
      .from('admin_audit_logs')
      .select('id')
      .limit(1)
    expect(activeAuditErr).toBeNull()
    expect(activeAuditRead?.length).toBe(1)

    // Deactivate partner via super_admin
    const { error: deactErr } = await superAdminClient
      .from('admin_profiles')
      .update({ is_active: false })
      .eq('id', partner.profileId ?? '')
    expect(deactErr).toBeNull()

    // Confirm ADMIN_STATUS_CHANGE audit row logged
    const { data: statusAudit } = await superAdminClient
      .from('admin_audit_logs')
      .select('action')
      .eq('entity_type', 'admin_profiles')
      .eq('entity_id', partner.profileId ?? '')
      .eq('action', 'ADMIN_STATUS_CHANGE')
      .single()
    expect(statusAudit?.action).toBe('ADMIN_STATUS_CHANGE')

    // Deactivated partner is absent from public_partner_contacts
    const { data: publicContacts } = await anonClient
      .from('public_partner_contacts')
      .select('id')
      .eq('id', partner.profileId ?? '')
    expect(publicContacts).toEqual([])

    // Using the SAME JWT session, deactivated partner is immediately blocked
    const { data: blockedInquiries } = await partner.client.from('inquiries').select('id')
    expect(blockedInquiries).toEqual([])

    const { data: blockedAuditLogs } = await partner.client.from('admin_audit_logs').select('id')
    expect(blockedAuditLogs).toEqual([])

    const { error: blockedInsertProp } = await partner.client.from('properties').insert({
      slug: `deactivated-blocked-${String(Date.now())}`,
      title: 'Should Fail',
      transaction_type: 'sale',
      category: 'residential',
      price_inr: 1000000,
      area_sqft: 500,
      sector_location: 'Alpha-1',
      address: 'Blocked',
    })
    expect(blockedInsertProp).not.toBeNull()

    const { error: blockedInsertMedia } = await partner.client.from('property_media').insert({
      property_id: '33333333-3333-4333-8333-333333333301',
      media_type: 'photo',
      cloudinary_public_id: 'blocked/media',
      secure_url: 'https://example.com/blocked.webp',
    })
    expect(blockedInsertMedia).not.toBeNull()
  })

  it('partner_admin cannot manage admin_profiles; super_admin can, and cannot deactivate the last active super_admin', async () => {
    const partner = await createEphemeralPartner({
      emailPrefix: 'role-partner',
      fullName: 'Role Check Partner',
      role: 'partner_admin',
    })
    const invitee = await createEphemeralPartner({
      emailPrefix: 'invitee',
      fullName: 'New Invitee',
      role: 'partner_admin',
      createProfile: false,
    })

    // partner_admin cannot INSERT into admin_profiles
    const { error: partnerInsertErr } = await partner.client.from('admin_profiles').insert({
      user_id: invitee.userId,
      full_name: 'Blocked Invite',
      email: invitee.email,
      phones: ['9800000001'],
      role: 'partner_admin',
    })
    expect(partnerInsertErr).not.toBeNull()

    // partner_admin cannot UPDATE admin_profiles (even their own row)
    const { data: partnerUpdateRows, error: partnerUpdateErr } = await partner.client
      .from('admin_profiles')
      .update({ role: 'super_admin' })
      .eq('id', partner.profileId ?? '')
      .select('id')
    expect(partnerUpdateErr === null ? partnerUpdateRows : []).toEqual([])

    // super_admin CAN insert into admin_profiles -> logs ADMIN_INVITE
    const { data: invitedProfile, error: superInsertErr } = await superAdminClient
      .from('admin_profiles')
      .insert({
        user_id: invitee.userId,
        full_name: 'Invited Partner Admin',
        email: invitee.email,
        phones: ['9800000002'],
        role: 'partner_admin',
      })
      .select('id')
      .single()
    expect(superInsertErr).toBeNull()
    expect(invitedProfile?.id).toBeTruthy()

    const { data: inviteAudit } = await superAdminClient
      .from('admin_audit_logs')
      .select('action, actor_name')
      .eq('entity_type', 'admin_profiles')
      .eq('entity_id', invitedProfile?.id ?? '')
      .eq('action', 'ADMIN_INVITE')
      .single()
    expect(inviteAudit?.actor_name).toBe('Naresh Kumar')

    // Last super_admin protection test (temporarily deactivate Sanjay & Rahul, verify Naresh cannot be deactivated/demoted, then restore)
    try {
      const { error: deactTwoErr } = await serviceClient
        .from('admin_profiles')
        .update({ is_active: false })
        .in('id', [SEEDED_SANJAY_PROFILE_ID, SEEDED_RAHUL_PROFILE_ID])
      expect(deactTwoErr).toBeNull()

      const { error: lastSuperDeactErr } = await superAdminClient
        .from('admin_profiles')
        .update({ is_active: false })
        .eq('email', SEEDED_SUPER_ADMIN_EMAIL)
      expect(lastSuperDeactErr).not.toBeNull()
      expect(lastSuperDeactErr?.message).toContain('last active super_admin')

      const { error: lastSuperDemoteErr } = await superAdminClient
        .from('admin_profiles')
        .update({ role: 'partner_admin' })
        .eq('email', SEEDED_SUPER_ADMIN_EMAIL)
      expect(lastSuperDemoteErr).not.toBeNull()
      expect(lastSuperDemoteErr?.message).toContain('last active super_admin')
    } finally {
      await serviceClient
        .from('admin_profiles')
        .update({ is_active: true })
        .in('id', [SEEDED_SANJAY_PROFILE_ID, SEEDED_RAHUL_PROFILE_ID])
    }
  })

  it('neither partner_admin nor super_admin can INSERT, UPDATE, or DELETE any row in admin_audit_logs', async () => {
    const partner = await createEphemeralPartner({
      emailPrefix: 'audit-immutable',
      fullName: 'Audit Immutability Tester',
      role: 'partner_admin',
    })

    const { data: someAudit } = await superAdminClient
      .from('admin_audit_logs')
      .select('id')
      .limit(1)
      .single()
    expect(someAudit?.id).toBeTruthy()
    const targetAuditId = someAudit?.id ?? ''

    for (const adminClient of [partner.client, superAdminClient]) {
      const { error: insErr } = await adminClient.from('admin_audit_logs').insert({
        actor_name: 'Tamper',
        actor_email: 'tamper@test.local',
        action: 'CREATE',
        entity_type: 'properties',
        entity_label: 'Tampered',
      })
      expect(insErr).not.toBeNull()

      const { error: updErr } = await adminClient
        .from('admin_audit_logs')
        .update({ actor_name: 'Tampered' })
        .eq('id', targetAuditId)
      expect(updErr).not.toBeNull()

      const { error: delErr } = await adminClient
        .from('admin_audit_logs')
        .delete()
        .eq('id', targetAuditId)
      expect(delErr).not.toBeNull()
    }
  })
})
