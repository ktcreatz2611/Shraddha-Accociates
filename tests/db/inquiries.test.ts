import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { Database } from '@/types/database'

import { ensureLocalEdgeFunctions, getLocalSupabaseCredentials } from './local-supabase'

const RAHUL_EMAIL = 'rahuljumar@gmail.com'
const DEV_PASSWORD = 'DevPartner!2026'

const SEEDED_PROP_ALPHA_ID = '33333333-3333-4333-8333-333333333301' // assigned to Naresh
const SEEDED_PROP_DRAFT_ID = '33333333-3333-4333-8333-333333333304' // draft

const TEST_ORIGIN = 'http://127.0.0.1:4174'

interface SubmitResponseBody {
  inquiry_id?: string | null
  assigned_partner?: { full_name: string; phones: string[] } | null
  preferred_visit_at?: string | null
  inquiry_type?: string
  accepted?: boolean
  error?: string
}

async function postInquiry(
  url: string,
  body: Record<string, unknown>,
  origin: string = TEST_ORIGIN,
): Promise<{ status: number; body: SubmitResponseBody; retryAfter: string | null }> {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Origin: origin,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })
  const parsed = (await res.json()) as SubmitResponseBody
  return {
    status: res.status,
    body: parsed,
    retryAfter: res.headers.get('Retry-After'),
  }
}

describe('Step 07 — submit-inquiry Edge Function, RLS & Audit Triggers', () => {
  let serviceClient: SupabaseClient<Database>
  let anonClient: SupabaseClient<Database>
  let rahulClient: SupabaseClient<Database>
  let submitInquiryUrl = ''
  let stopEdgeFn: () => void = () => {
    // No-op until initialized.
  }

  const createdInquiryIds: string[] = []

  beforeAll(async () => {
    const creds = getLocalSupabaseCredentials()
    serviceClient = createClient<Database>(creds.API_URL, creds.SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
    anonClient = createClient<Database>(creds.API_URL, creds.ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
    rahulClient = createClient<Database>(creds.API_URL, creds.ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })

    const { error: signInError } = await rahulClient.auth.signInWithPassword({
      email: RAHUL_EMAIL,
      password: DEV_PASSWORD,
    })
    if (signInError) {
      throw new Error(`Failed to sign in as Rahul Kumar: ${signInError.message}`)
    }

    const edge = await ensureLocalEdgeFunctions(creds.API_URL)
    submitInquiryUrl = edge.submitInquiryUrl
    stopEdgeFn = edge.stop
  }, 120_000)

  afterAll(async () => {
    try {
      if (createdInquiryIds.length > 0) {
        await serviceClient.from('inquiries').delete().in('id', createdInquiryIds)
      }
      await rahulClient.auth.signOut()
    } finally {
      stopEdgeFn()
    }
  })

  it('silently returns 200 fake-success on honeypot without inserting into DB', async () => {
    const honeypotPhone = '9900001111'
    const res = await postInquiry(submitInquiryUrl, {
      client_name: 'Spam Bot',
      client_phone: honeypotPhone,
      inquiry_type: 'callback',
      website_url: 'https://spam-link.example',
    })

    expect(res.status).toBe(200)
    expect(res.body.inquiry_id).toBeNull()
    expect(res.body.assigned_partner).toBeNull()
    expect(res.body.accepted).toBe(true)

    const { data: rows } = await serviceClient
      .from('inquiries')
      .select('id')
      .eq('client_phone', honeypotPhone)
    expect(rows).toEqual([])
  })

  it('rejects draft property_id and nonexistent property_id with 400', async () => {
    const draftRes = await postInquiry(submitInquiryUrl, {
      client_name: 'Test Buyer',
      client_phone: '9911002201',
      inquiry_type: 'callback',
      property_id: SEEDED_PROP_DRAFT_ID,
    })
    expect(draftRes.status).toBe(400)
    expect(draftRes.body.error).toMatch(/not available/i)

    const missingRes = await postInquiry(submitInquiryUrl, {
      client_name: 'Test Buyer',
      client_phone: '9911002201',
      inquiry_type: 'callback',
      property_id: '99999999-9999-4999-8999-999999999999',
    })
    expect(missingRes.status).toBe(400)
  })

  it('rejects invalid phone and past site-visit timestamp with 400', async () => {
    const badPhone = await postInquiry(submitInquiryUrl, {
      client_name: 'Test Buyer',
      client_phone: '12345',
      inquiry_type: 'callback',
    })
    expect(badPhone.status).toBe(400)

    const pastVisit = await postInquiry(submitInquiryUrl, {
      client_name: 'Test Buyer',
      client_phone: '9911002202',
      inquiry_type: 'site_visit',
      preferred_visit_at: new Date(Date.now() - 3600_000).toISOString(),
    })
    expect(pastVisit.status).toBe(400)
  })

  it('assigns property-linked inquiry to the property active partner (Naresh Kumar)', async () => {
    const visitIso = new Date(Date.now() + 48 * 3600_000).toISOString()
    const res = await postInquiry(submitInquiryUrl, {
      client_name: 'Ananya Buyer',
      client_phone: '+91 99110 02203',
      client_email: 'ananya@example.com',
      inquiry_type: 'site_visit',
      property_id: SEEDED_PROP_ALPHA_ID,
      preferred_visit_at: visitIso,
      message: 'Looking forward to inspecting the balcony.',
    })

    expect(res.status).toBe(201)
    expect(typeof res.body.inquiry_id).toBe('string')
    if (res.body.inquiry_id) createdInquiryIds.push(res.body.inquiry_id)
    expect(res.body.assigned_partner?.full_name).toBe('Naresh Kumar')
    expect(res.body.assigned_partner?.phones).toContain('7838683434')
    expect(Date.parse(res.body.preferred_visit_at ?? '')).toBe(Date.parse(visitIso))
    // Never leak internal admin fields
    expect(Object.keys(res.body.assigned_partner ?? {}).sort()).toEqual(['full_name', 'phones'])
  })

  it('rotates unlinked inquiries deterministically via round-robin across active partners', async () => {
    const { data: activePartners } = await serviceClient
      .from('admin_profiles')
      .select('id, full_name, created_at')
      .eq('is_active', true)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })

    expect((activePartners ?? []).length).toBeGreaterThanOrEqual(3)
    const partnersList = activePartners ?? []

    // Capture each partner's latest inquiry timestamp before the round-robin sequence
    const state = await Promise.all(
      partnersList.map(async (p) => {
        const { data: latest } = await serviceClient
          .from('inquiries')
          .select('created_at')
          .eq('assigned_partner_id', p.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()
        return {
          ...p,
          lastMs: latest?.created_at ? Date.parse(latest.created_at) : -1,
        }
      }),
    )

    state.sort((a, b) => {
      if (a.lastMs !== b.lastMs) return a.lastMs - b.lastMs
      const cDiff = Date.parse(a.created_at) - Date.parse(b.created_at)
      if (cDiff !== 0) return cDiff
      return a.id.localeCompare(b.id)
    })

    const assignedNames: string[] = []
    for (let i = 0; i < 3; i += 1) {
      const phone = `992200330${String(i + 1)}`
      const res = await postInquiry(submitInquiryUrl, {
        client_name: `Round Robin Lead ${String(i + 1)}`,
        client_phone: phone,
        inquiry_type: 'callback',
        message: 'Testing deterministic partner rotation',
      })
      expect(res.status).toBe(201)
      if (res.body.inquiry_id) createdInquiryIds.push(res.body.inquiry_id)
      assignedNames.push(res.body.assigned_partner?.full_name ?? '')
      // Slight tick so each Postgres created_at advances strictly
      await new Promise((resolve) => setTimeout(resolve, 25))
    }

    const expectedOrder = state.slice(0, 3).map((p) => p.full_name)
    expect(assignedNames).toEqual(expectedOrder)
    expect(new Set(assignedNames).size).toBe(3)
  })

  it('enforces 5 submissions per 15 minutes rate limit per normalized Indian phone (429)', async () => {
    const phoneFormats = [
      '9988776655',
      '+91 99887 76655',
      '91-9988776655',
      '09988776655',
      '9988776655',
    ]

    for (let i = 0; i < phoneFormats.length; i += 1) {
      const res = await postInquiry(submitInquiryUrl, {
        client_name: `Rate Limit Lead ${String(i + 1)}`,
        client_phone: phoneFormats[i],
        inquiry_type: 'general',
      })
      expect(res.status).toBe(201)
      if (res.body.inquiry_id) createdInquiryIds.push(res.body.inquiry_id)
    }

    const blocked = await postInquiry(submitInquiryUrl, {
      client_name: 'Rate Limit Blocked',
      client_phone: '+91-99887-76655',
      inquiry_type: 'general',
    })
    expect(blocked.status).toBe(429)
    expect(blocked.body.error).toMatch(/too many inquiries/i)
  })

  it('keeps anon unable to read inquiries and audits active admin updates with real actor_name', async () => {
    const leadId = createdInquiryIds[0]
    expect(leadId).toBeTruthy()
    if (!leadId) return

    // Anon cannot read public.inquiries
    const { data: anonRows, error: anonError } = await anonClient
      .from('inquiries')
      .select('id, client_name')
    expect(anonError !== null || anonRows.length === 0).toBe(true)

    // Active admin (Rahul Kumar) updates status & internal notes
    const { error: updateError } = await rahulClient
      .from('inquiries')
      .update({
        status: 'visit_scheduled',
        internal_notes: 'Confirmed 11 AM gate pass with owner.',
      })
      .eq('id', leadId)
    expect(updateError).toBeNull()

    // Audit trigger must log INQUIRY_STATUS under Rahul Kumar
    const { data: auditRows, error: auditError } = await serviceClient
      .from('admin_audit_logs')
      .select('action, actor_name, entity_type, entity_id')
      .eq('entity_type', 'inquiries')
      .eq('entity_id', leadId)
      .eq('action', 'INQUIRY_STATUS')
      .order('created_at', { ascending: false })
      .limit(1)

    expect(auditError).toBeNull()
    expect(auditRows?.[0]?.actor_name).toBe('Rahul Kumar')
    expect(auditRows?.[0]?.action).toBe('INQUIRY_STATUS')
  })
})
