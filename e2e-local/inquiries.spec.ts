import { readFile } from 'node:fs/promises'

import { expect, test } from '@playwright/test'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/types/database'

import { ensureLocalEdgeFunctions, getLocalSupabaseCredentials } from '../tests/db/local-supabase'

const RAHUL_EMAIL = 'rahuljumar@gmail.com'
const RAHUL_PASSWORD = 'DevPartner!2026'

function futureDateTimeLocalValue(daysAhead = 4): string {
  const d = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000)
  d.setMinutes(0, 0, 0)
  d.setHours(11)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

test.describe('Full-Stack Inquiries, Site-Visit .ics & Realtime Admin Inbox', () => {
  test.describe.configure({ mode: 'serial' })

  let serviceClient: SupabaseClient<Database>
  let stopEdgeFn: () => void = () => {
    // No-op until initialized.
  }
  let createdInquiryId: string | null = null

  test.beforeAll(async () => {
    test.setTimeout(120_000)
    const creds = getLocalSupabaseCredentials()
    serviceClient = createClient<Database>(creds.API_URL, creds.SERVICE_ROLE_KEY, {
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
    } finally {
      stopEdgeFn()
    }
  })

  test('anonymous visitor books site visit with .ics download; Rahul Kumar manages lead in /admin/messages with audit log', async ({
    page,
  }) => {
    const suffix = String(Date.now()).slice(-6)
    const leadName = `E2E Buyer ${suffix}`
    const leadPhone = `9876${suffix}`
    const internalNote = `Verified budget & gate pass ${suffix}`

    // 1. Anonymous visitor visits /contact and submits a real site-visit request
    await page.goto('/contact')
    await expect(page.getByTestId('contact-route')).toBeVisible()

    await page.getByTestId('inquiry-type-site_visit').click()
    await page.getByTestId('inquiry-name-input').fill(leadName)
    await page.getByTestId('inquiry-phone-input').fill(leadPhone)
    await page.getByTestId('inquiry-email-input').fill(`buyer-${suffix}@example.com`)
    await page.getByTestId('inquiry-visit-input').fill(futureDateTimeLocalValue(4))
    await page.getByTestId('inquiry-message-input').fill('Interested in Alpha-1 site visit.')

    await page.getByTestId('inquiry-submit-button').click()
    await expect(page.getByTestId('inquiry-success-card')).toBeVisible()
    await expect(page.getByTestId('download-ics-button')).toBeVisible()

    // Download and verify .ics invite content
    const downloadPromise = page.waitForEvent('download')
    await page.getByTestId('download-ics-button').click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/\.ics$/)

    const icsPath = await download.path()
    expect(icsPath).not.toBeNull()
    if (icsPath) {
      const icsContent = await readFile(icsPath, 'utf8')
      expect(icsContent).toContain('BEGIN:VCALENDAR\r\n')
      expect(icsContent).toContain('BEGIN:VEVENT\r\n')
      expect(icsContent).toContain('DTSTART:')
      expect(icsContent).toContain('DTEND:')
      expect(icsContent).toContain('END:VCALENDAR\r\n')
    }

    // Capture the created inquiry id for cleanup & audit assertion
    const { data: dbLead } = await serviceClient
      .from('inquiries')
      .select('id, status')
      .eq('client_phone', leadPhone)
      .order('created_at', { ascending: false })
      .limit(1)
      .single()

    expect(dbLead?.id).toBeTruthy()
    createdInquiryId = dbLead?.id ?? null

    // 2. Log in as Rahul Kumar
    await page.goto('/admin/login')
    await page.getByLabel(/email address/i).fill(RAHUL_EMAIL)
    await page.getByLabel(/^password/i).fill(RAHUL_PASSWORD)
    await page.getByTestId('login-submit-button').click()

    await expect(page).toHaveURL(/\/admin$/)
    await expect(page.getByTestId('admin-topbar-name')).toHaveText('Rahul Kumar')

    // Unread badge should be visible on sidebar link
    await expect(page.getByTestId('admin-messages-unread-badge')).toBeVisible()

    // 3. Navigate to /admin/messages and open the new inquiry
    await page.getByRole('link', { name: /Messages & Visits/i }).click()
    await expect(page).toHaveURL(/\/admin\/messages$/)
    await expect(page.getByTestId('admin-messages-route')).toBeVisible()

    await page.getByTestId('inbox-search-input').fill(leadName)
    const row = page.getByTestId(`inquiry-row-${String(createdInquiryId)}`)
    await expect(row).toBeVisible()
    await row.click()

    // 4. Update status to visit_scheduled and save internal note
    await expect(page.getByTestId('inquiry-detail-drawer')).toBeVisible()
    await page.getByTestId('drawer-status-select').selectOption('visit_scheduled')
    await page.getByTestId('drawer-notes-textarea').fill(internalNote)
    await page.getByTestId('drawer-save-button').click()
    await expect(page.getByTestId('drawer-save-success')).toBeVisible()

    // 5. Reload and verify persistence
    await page.reload()
    await expect(page.getByTestId('admin-messages-route')).toBeVisible()
    await page.getByTestId('inbox-search-input').fill(leadName)
    await page.getByTestId(`inquiry-row-${String(createdInquiryId)}`).click()
    await expect(page.getByTestId('drawer-status-select')).toHaveValue('visit_scheduled')
    await expect(page.getByTestId('drawer-notes-textarea')).toHaveValue(internalNote)

    // 6. Verify immutable INQUIRY_STATUS audit row under Rahul Kumar
    const { data: auditRows, error: auditError } = await serviceClient
      .from('admin_audit_logs')
      .select('action, actor_name, entity_id')
      .eq('entity_type', 'inquiries')
      .eq('entity_id', String(createdInquiryId))
      .eq('action', 'INQUIRY_STATUS')
      .order('created_at', { ascending: false })
      .limit(1)

    expect(auditError).toBeNull()
    expect(auditRows?.[0]?.actor_name).toBe('Rahul Kumar')
  })
})
