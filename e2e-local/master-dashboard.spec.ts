import { readFile } from 'node:fs/promises'

import { expect, test } from '@playwright/test'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/types/database'

import { ensureLocalEdgeFunctions, getLocalSupabaseCredentials } from '../tests/db/local-supabase'

const NARESH_EMAIL = 'nareshkumareldeco@gmail.com'
const SANJAY_EMAIL = 'spsanjaygaur@gmail.com'
const RAHUL_EMAIL = 'rahuljumar@gmail.com'
const DEV_PASSWORD = 'DevPartner!2026'

test.describe('Full-Stack Master Activity Dashboard (Cross-Partner Live Audit & Backups)', () => {
  test.describe.configure({ mode: 'serial' })

  let serviceClient: SupabaseClient<Database>
  let nareshClient: SupabaseClient<Database>
  let rahulClient: SupabaseClient<Database>
  let stopEdgeFn: () => void = () => {
    // No-op until initialized.
  }

  let createdPropertyId: string | null = null
  let createdInquiryId: string | null = null

  test.beforeAll(async () => {
    test.setTimeout(120_000)
    const creds = getLocalSupabaseCredentials()
    serviceClient = createClient<Database>(creds.API_URL, creds.SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
    nareshClient = createClient<Database>(creds.API_URL, creds.ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
    rahulClient = createClient<Database>(creds.API_URL, creds.ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })

    const edge = await ensureLocalEdgeFunctions(creds.API_URL)
    stopEdgeFn = edge.stop
  })

  test.afterAll(async () => {
    try {
      if (createdInquiryId) {
        await serviceClient.from('inquiries').delete().eq('id', createdInquiryId)
      }
      if (createdPropertyId) {
        await serviceClient.from('properties').delete().eq('id', createdPropertyId)
      }
    } finally {
      stopEdgeFn()
    }
  })

  test('shows both Naresh and Rahul actions to Sanjay, supports filtering, Diff Drawer, Health Monitor & Backup JSON download', async ({
    page,
  }) => {
    const suffix = String(Date.now()).slice(-6)
    const propTitle = `Dashboard Audit Test ${suffix}`
    const buyerName = `Dashboard Lead ${suffix}`

    // 1. Naresh signs in and creates a real listing (triggers CREATE audit log)
    const { error: nareshAuthErr } = await nareshClient.auth.signInWithPassword({
      email: NARESH_EMAIL,
      password: DEV_PASSWORD,
    })
    expect(nareshAuthErr).toBeNull()

    const { data: createdProp, error: propErr } = await nareshClient
      .from('properties')
      .insert({
        title: propTitle,
        slug: `dashboard-audit-test-${suffix}`,
        transaction_type: 'sale',
        category: 'residential',
        status: 'draft',
        price_inr: 9500000,
        area_sqft: 1500,
        sector_location: 'Beta-1',
        address: 'Block B, Beta-1, Greater Noida',
      })
      .select('id')
      .single()
    expect(propErr).toBeNull()
    createdPropertyId = createdProp?.id ?? null

    // 2. Seed an inquiry and have Rahul update its status (triggers INQUIRY_STATUS audit log)
    const { data: seededInq, error: inqInsertErr } = await serviceClient
      .from('inquiries')
      .insert({
        client_name: buyerName,
        client_phone: `9899${suffix}`,
        inquiry_type: 'callback',
        status: 'new',
      })
      .select('id')
      .single()
    expect(inqInsertErr).toBeNull()
    createdInquiryId = seededInq?.id ?? null

    const { error: rahulAuthErr } = await rahulClient.auth.signInWithPassword({
      email: RAHUL_EMAIL,
      password: DEV_PASSWORD,
    })
    expect(rahulAuthErr).toBeNull()

    const { error: inqUpdateErr } = await rahulClient
      .from('inquiries')
      .update({ status: 'contacted', internal_notes: `Called by Rahul ${suffix}` })
      .eq('id', String(createdInquiryId))
    expect(inqUpdateErr).toBeNull()

    // 3. Sign in as Sanjay Singh in the browser and open /admin Master Activity Dashboard
    await page.goto('/admin/login')
    await page.getByLabel(/email address/i).fill(SANJAY_EMAIL)
    await page.getByLabel(/^password/i).fill(DEV_PASSWORD)
    await page.getByTestId('login-submit-button').click()

    await expect(page).toHaveURL(/\/admin$/)
    await expect(page.getByTestId('kpi-active-listings')).toBeVisible()
    await expect(page.getByTestId('partner-breakdown-section')).toBeVisible()

    // Both Naresh's and Rahul's actions appear in the timeline and partner breakdown cards
    const timeline = page.getByTestId('audit-timeline-list')
    await expect(timeline).toBeVisible()
    await expect(timeline).toContainText(propTitle)
    await expect(timeline).toContainText(buyerName)

    await expect(page.getByTestId(`partner-card-${NARESH_EMAIL}`)).toBeVisible()
    await expect(page.getByTestId(`partner-card-${RAHUL_EMAIL}`)).toBeVisible()
    await expect(page.getByTestId(`partner-card-${SANJAY_EMAIL}`)).toBeVisible()

    // Filter by Actor = Rahul Kumar and Action = INQUIRY_STATUS
    await page.getByTestId('audit-filter-actor').selectOption(RAHUL_EMAIL)
    await page.getByTestId('audit-filter-action').selectOption('INQUIRY_STATUS')
    await expect(timeline).toContainText(buyerName)
    await expect(timeline).not.toContainText(propTitle)

    // Open Before/After JSON Diff Drawer and verify changed field (`status`) renders
    await timeline.getByRole('button').filter({ hasText: buyerName }).first().click()
    const drawer = page.getByTestId('audit-diff-drawer')
    await expect(drawer).toBeVisible()
    await expect(drawer.getByTestId('diff-changed-status')).toBeVisible()
    await expect(drawer.getByTestId('diff-changed-status')).toContainText('contacted')
    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()

    // Verify Free-Tier Health Monitor renders real DB metrics & trigger Backup JSON download
    await expect(page.getByTestId('health-db-usage')).toContainText(/MB \/ 500 MB/)

    const downloadPromise = page.waitForEvent('download')
    await page.getByTestId('download-backup-json-button').click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/^shraddha-backup-.*\.json$/)

    const jsonPath = await download.path()
    expect(jsonPath).not.toBeNull()
    if (jsonPath) {
      const parsed = JSON.parse(await readFile(jsonPath, 'utf8')) as {
        tables: Record<string, unknown[]>
      }
      expect(Array.isArray(parsed.tables.properties)).toBe(true)
      expect(Array.isArray(parsed.tables.admin_audit_logs)).toBe(true)
      expect(Array.isArray(parsed.tables.admin_profiles)).toBe(true)
    }
  })
})
