import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { Database } from '@/types/database'

import {
  ensureLocalEdgeFunctions,
  getLocalSupabaseCredentials,
  LOCAL_TEST_CRON_SECRET,
} from './local-supabase'

const SANJAY_EMAIL = 'spsanjaygaur@gmail.com'
const DEV_PASSWORD = 'DevPartner!2026'

describe('Step 8: Master Dashboard Health RPC, Saved-Search Alerts & Daily Maintenance', () => {
  let serviceClient: SupabaseClient<Database>
  let anonClient: SupabaseClient<Database>
  let sanjayClient: SupabaseClient<Database>
  let sanjayToken = ''

  let subscribeAlertUrl = ''
  let matchPropertyAlertsUrl = ''
  let dailyMaintenanceUrl = ''
  let stopEdgeFn: () => void = () => {
    // No-op until started.
  }

  const createdAlertIds: string[] = []
  let createdPropertyId: string | null = null
  let stalePropertyId: string | null = null
  let createdInquiryId: string | null = null

  beforeAll(async () => {
    const creds = getLocalSupabaseCredentials()
    serviceClient = createClient<Database>(creds.API_URL, creds.SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
    anonClient = createClient<Database>(creds.API_URL, creds.ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
    sanjayClient = createClient<Database>(creds.API_URL, creds.ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })

    const { data: authData, error: authErr } = await sanjayClient.auth.signInWithPassword({
      email: SANJAY_EMAIL,
      password: DEV_PASSWORD,
    })
    if (authErr) {
      throw new Error(`Could not sign in Sanjay Singh: ${authErr.message}`)
    }
    sanjayToken = authData.session.access_token

    const edge = await ensureLocalEdgeFunctions(creds.API_URL)
    subscribeAlertUrl = edge.subscribeAlertUrl
    matchPropertyAlertsUrl = edge.matchPropertyAlertsUrl
    dailyMaintenanceUrl = edge.dailyMaintenanceUrl
    stopEdgeFn = edge.stop
  }, 120_000)

  afterAll(async () => {
    try {
      if (createdAlertIds.length > 0) {
        await serviceClient.from('property_alerts').delete().in('id', createdAlertIds)
      }
      if (createdInquiryId) {
        await serviceClient.from('inquiries').delete().eq('id', createdInquiryId)
      }
      if (createdPropertyId) {
        await serviceClient.from('properties').delete().eq('id', createdPropertyId)
      }
      if (stalePropertyId) {
        await serviceClient.from('properties').delete().eq('id', stalePropertyId)
      }
    } finally {
      stopEdgeFn()
    }
  })

  it('get_free_tier_health() rejects anon and returns real DB metrics for active admins', async () => {
    const anonRes = await anonClient.rpc('get_free_tier_health')
    expect(anonRes.error).not.toBeNull()

    const adminRes = await sanjayClient.rpc('get_free_tier_health')
    expect(adminRes.error).toBeNull()
    const row = adminRes.data?.[0]
    expect(row).toBeDefined()
    expect(Number(row?.properties_count)).toBeGreaterThanOrEqual(4)
    expect(Number(row?.admin_profiles_count)).toBeGreaterThanOrEqual(3)
    expect(Number(row?.db_size_bytes)).toBeGreaterThan(0)
  })

  it('subscribe-alert silently accepts honeypot without writing DB and rate limits after 5 submissions per email', async () => {
    const stamp = String(Date.now())
    const honeypotEmail = `bot-${stamp}@example.com`

    const botRes = await fetch(subscribeAlertUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Spam Bot',
        client_email: honeypotEmail,
        website_url: 'https://spam.invalid',
      }),
    })
    expect(botRes.status).toBe(200)
    const botBody = (await botRes.json()) as { alert_id: string | null; subscribed: boolean }
    expect(botBody.alert_id).toBeNull()
    expect(botBody.subscribed).toBe(true)

    const { count: botDbCount } = await serviceClient
      .from('property_alerts')
      .select('id', { count: 'exact', head: true })
      .eq('client_email', honeypotEmail)
    expect(botDbCount).toBe(0)

    // Submit 5 real alerts for the same email -> 201, 6th -> 429
    const rateEmail = `rate-${stamp}@example.com`
    for (let i = 0; i < 5; i += 1) {
      const res = await fetch(subscribeAlertUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_name: `Buyer ${String(i)}`,
          client_email: rateEmail,
          category: 'residential',
          transaction_type: 'sale',
          max_price_inr: 15000000,
          min_bedrooms: 3,
          sector_location: 'Alpha-1',
        }),
      })
      expect(res.status).toBe(201)
      const json = (await res.json()) as { alert_id: string }
      createdAlertIds.push(json.alert_id)
    }

    const sixthRes = await fetch(subscribeAlertUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Buyer 6',
        client_email: rateEmail.toUpperCase(),
        category: 'residential',
      }),
    })
    expect(sixthRes.status).toBe(429)
  })

  it('match-property-alerts rejects anon (401) and accurately matches active alerts for an admin', async () => {
    const anonRes = await fetch(matchPropertyAlertsUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ property_id: '00000000-0000-4000-8000-000000000000' }),
    })
    expect(anonRes.status).toBe(401)

    const stamp = String(Date.now())
    const slug = `test-match-alert-${stamp}`
    const { data: prop, error: propErr } = await serviceClient
      .from('properties')
      .insert({
        title: `Test Alert Match Residence ${stamp}`,
        slug,
        transaction_type: 'sale',
        category: 'residential',
        status: 'available',
        price_inr: 12000000,
        area_sqft: 1750,
        bedrooms: 3,
        bathrooms: 3,
        sector_location: 'Alpha-1',
        address: 'Block A, Alpha-1, Greater Noida',
      })
      .select('id')
      .single()

    if (propErr) throw new Error(propErr.message)
    createdPropertyId = prop.id

    // One matching alert, one non-matching (budget too low)
    const { data: insertedAlerts, error: alertErr } = await serviceClient
      .from('property_alerts')
      .insert([
        {
          client_name: 'Matching Buyer',
          client_email: `match-${stamp}@example.com`,
          category: 'residential',
          transaction_type: 'sale',
          max_price_inr: 13000000,
          min_bedrooms: 3,
          sector_location: 'alpha-1',
          is_active: true,
        },
        {
          client_name: 'Low Budget Buyer',
          client_email: `low-${stamp}@example.com`,
          category: 'residential',
          transaction_type: 'sale',
          max_price_inr: 5000000,
          min_bedrooms: 3,
          sector_location: 'alpha-1',
          is_active: true,
        },
      ])
      .select('id')

    if (alertErr) {
      throw new Error(alertErr.message)
    }
    for (const a of insertedAlerts) createdAlertIds.push(a.id)

    const matchRes = await fetch(matchPropertyAlertsUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sanjayToken}`,
      },
      body: JSON.stringify({ property_id: prop.id }),
    })

    expect(matchRes.status).toBe(200)
    const matchBody = (await matchRes.json()) as { matched_count: number; notified_count: number }
    expect(matchBody.matched_count).toBeGreaterThanOrEqual(1)
    // In local dev without BREVO_API_KEY, notified_count safely stays 0 without erroring.
    expect(matchBody.notified_count).toBe(0)
  })

  it('daily-maintenance rejects invalid CRON_SECRET (401), escalates >2h inquiry, and flags >60d listing', async () => {
    const badRes = await fetch(dailyMaintenanceUrl, {
      method: 'POST',
      headers: { 'x-cron-secret': 'wrong-secret' },
    })
    expect(badRes.status).toBe(401)

    const missingRes = await fetch(dailyMaintenanceUrl, {
      method: 'POST',
    })
    expect(missingRes.status).toBe(401)

    // Backdate an uncontacted inquiry (>2 hours old)
    const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString()
    const { data: oldInq, error: inqErr } = await serviceClient
      .from('inquiries')
      .insert({
        client_name: 'SLA Overdue Buyer',
        client_phone: '9876500111',
        inquiry_type: 'callback',
        status: 'new',
        sla_escalated_at: null,
        created_at: threeHoursAgo,
      })
      .select('id')
      .single()

    if (inqErr) throw new Error(inqErr.message)
    createdInquiryId = oldInq.id

    // Insert a dedicated stale property with updated_at >60 days ago (BEFORE UPDATE trigger won't overwrite on INSERT)
    const seventyDaysAgo = new Date(Date.now() - 70 * 24 * 60 * 60 * 1000).toISOString()
    const staleStamp = String(Date.now())
    const { data: staleProp, error: staleInsertErr } = await serviceClient
      .from('properties')
      .insert({
        title: `Stale Test Property ${staleStamp}`,
        slug: `stale-test-property-${staleStamp}`,
        transaction_type: 'sale',
        category: 'residential',
        status: 'available',
        is_stale_flagged: false,
        price_inr: 8800000,
        area_sqft: 1350,
        sector_location: 'Gamma-1',
        address: 'Block D, Gamma-1, Greater Noida',
        updated_at: seventyDaysAgo,
      })
      .select('id')
      .single()
    if (staleInsertErr) {
      throw new Error(staleInsertErr.message)
    }
    stalePropertyId = staleProp.id

    const okRes = await fetch(dailyMaintenanceUrl, {
      method: 'POST',
      headers: { 'x-cron-secret': LOCAL_TEST_CRON_SECRET },
    })
    expect(okRes.status).toBe(200)
    const summary = (await okRes.json()) as {
      escalated_inquiries: number
      stale_flagged_properties: number
    }
    expect(summary.escalated_inquiries).toBeGreaterThanOrEqual(1)
    expect(summary.stale_flagged_properties).toBeGreaterThanOrEqual(1)

    const { data: updatedInq } = await serviceClient
      .from('inquiries')
      .select('sla_escalated_at')
      .eq('id', oldInq.id)
      .single()
    expect(updatedInq?.sla_escalated_at).not.toBeNull()

    const { data: updatedProp } = await serviceClient
      .from('properties')
      .select('is_stale_flagged')
      .eq('id', staleProp.id)
      .single()
    expect(updatedProp?.is_stale_flagged).toBe(true)

    // Verify service-role updates produced clean System-authored audit log rows (Guardrail #2)
    const { data: sysAudit } = await serviceClient
      .from('admin_audit_logs')
      .select('actor_user_id, actor_email')
      .eq('entity_id', oldInq.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    expect(sysAudit?.actor_user_id).toBeNull()
    expect(sysAudit?.actor_email).toBe('system@shraddha.local')
  })
})
