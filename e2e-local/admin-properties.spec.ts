import { expect, type Page, test } from '@playwright/test'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/types/database'

import {
  ensureLocalEdgeFunctions,
  getLocalSupabaseCredentials,
  LOCAL_TEST_CLOUDINARY,
} from '../tests/db/local-supabase'

const SANJAY_EMAIL = 'spsanjaygaur@gmail.com'
const SANJAY_PASSWORD = 'DevPartner!2026'

// Minimal valid 1x1 PNG buffer (decodable in Chromium canvas)
const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/admin/login')
  await expect(page.getByTestId('admin-login-route')).toBeVisible()
  await page.getByLabel(/email address/i).fill(email)
  await page.getByLabel(/^password/i).fill(password)
  await page.getByTestId('login-submit-button').click()
}

test.describe('Full-Stack Admin Properties CRUD & Cloudinary Media Pipeline', () => {
  test.describe.configure({ mode: 'serial' })

  let serviceClient: SupabaseClient<Database>
  let stopEdgeFn: () => void = () => {
    // No-op until initialized in beforeAll.
  }
  let createdPropertyId: string | null = null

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
      if (createdPropertyId) {
        await serviceClient.from('properties').delete().eq('id', createdPropertyId)
      }
    } finally {
      stopEdgeFn()
    }
  })

  test('Sanjay Singh creates a 3BHK flat in Alpha-1, manages Cloudinary media, updates price, verifies persistence & audit logs', async ({
    page,
  }) => {
    const suffix = `${String(Date.now())}-${Math.random().toString(36).slice(2, 6)}`
    const title = `E2E Sunlit 3BHK Alpha-1 ${suffix}`
    const slug = `e2e-sunlit-3bhk-alpha-1-${suffix}`

    // Intercept ONLY the external Cloudinary upload request; everything else hits real local Supabase & Edge Functions.
    let uploadCounter = 0
    await page.route('https://api.cloudinary.com/v1_1/**', async (route) => {
      uploadCounter += 1
      const reqUrl = route.request().url()
      if (!reqUrl.includes('/image/upload')) {
        await route.continue()
        return
      }
      const match = /\/admin\/properties\/([0-9a-f-]{36})\/edit/i.exec(page.url())
      const propertyId = match?.[1] ?? 'unknown'
      const publicId = `shraddha-associates/${propertyId}/e2e-photo-${String(uploadCounter)}`
      const secureUrl = `https://res.cloudinary.com/${LOCAL_TEST_CLOUDINARY.cloudName}/image/upload/v1/${publicId}.webp`
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ public_id: publicId, secure_url: secureUrl }),
      })
    })

    // 1. Log in as Sanjay Singh
    await signIn(page, SANJAY_EMAIL, SANJAY_PASSWORD)
    await expect(page).toHaveURL(/\/admin$/)
    await expect(page.getByTestId('admin-topbar-name')).toHaveText('Sanjay Singh')

    // 2. Navigate to Properties list and click Add Property
    await page.getByRole('link', { name: 'Properties', exact: true }).click()
    await expect(page).toHaveURL(/\/admin\/properties$/)
    await expect(page.getByTestId('admin-properties-route')).toBeVisible()

    await page.getByTestId('new-property-button').click()
    await expect(page).toHaveURL(/\/admin\/properties\/new$/)
    await expect(page.getByTestId('admin-property-create-route')).toBeVisible()

    // 3. Create Residential 3BHK flat in Alpha-1
    await page.getByTestId('prop-title-input').fill(title)
    await expect(page.getByTestId('prop-slug-input')).toHaveValue(slug)
    await page.getByTestId('prop-category-select').selectOption('residential')
    await page.getByTestId('prop-transaction-select').selectOption('sale')
    await page.getByTestId('prop-status-select').selectOption('available')
    await page.getByTestId('prop-price-input').fill('8500000')
    await expect(page.getByTestId('prop-price-preview')).toContainText('₹85 Lakh')
    await page.getByTestId('prop-area-input').fill('1650')
    await page.getByTestId('prop-bedrooms-input').fill('3')
    await page.getByTestId('prop-bathrooms-input').fill('3')
    await page.getByTestId('sector-chip-Alpha-1').click()
    await page.getByTestId('prop-address-input').fill('Block C, Alpha-1, Greater Noida 201308')
    await page.getByTestId('prop-description-input').fill('Bright corner 3BHK flat for E2E test.')
    await page.getByTestId('prop-3d-tower-floors').fill('14')
    await page.getByTestId('prop-3d-highlighted-floor').fill('7')
    await page.getByTestId('prop-3d-preset').selectOption('3bhk')
    await page.getByTestId('property-form-submit').click()

    await expect(page).toHaveURL(/\/admin\/properties\/[0-9a-f-]{36}\/edit$/)
    const idMatch = /\/admin\/properties\/([0-9a-f-]{36})\/edit$/.exec(page.url())
    expect(idMatch?.[1]).toBeTruthy()
    createdPropertyId = idMatch?.[1] ?? null

    // 4. Upload 2 real PNG images through Canvas -> sign_upload -> intercepted Cloudinary -> DB insert
    const pngBuffer = Buffer.from(SAMPLE_PNG_BASE64, 'base64')
    await page.getByTestId('media-file-input').setInputFiles([
      { name: 'living-room.png', mimeType: 'image/png', buffer: pngBuffer },
      { name: 'balcony-view.png', mimeType: 'image/png', buffer: pngBuffer },
    ])

    await expect(page.getByTestId('media-item-0')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('media-item-1')).toBeVisible({ timeout: 20_000 })
    expect(uploadCounter).toBe(2)

    // 5. Set 2nd photo as cover
    await page.getByTestId('media-set-cover-1').click()
    await expect(page.getByTestId('media-cover-badge-1')).toBeVisible()

    // 6. Edit caption on 2nd photo
    await page.getByTestId('media-edit-caption-1').click()
    await page.getByTestId('media-caption-input').fill('Sunset Balcony View')
    await page.getByTestId('media-caption-save').click()
    await expect(page.getByTestId('media-item-1')).toContainText('Sunset Balcony View')

    // 7. Reorder 2nd photo UP to 1st slot
    await page.getByTestId('media-move-up-1').click()
    await expect(page.getByTestId('media-item-0')).toContainText('Sunset Balcony View')
    await expect(page.getByTestId('media-cover-badge-0')).toBeVisible()

    // 8. Delete the other photo (now at index 1) via real cloudinary-media Edge Function
    await page.getByTestId('media-delete-1').click()
    const deleteDialog = page.getByTestId('confirm-delete-media-dialog')
    await expect(deleteDialog).toBeVisible()
    await deleteDialog.getByTestId('confirm-delete-media-dialog-confirm').click()
    await expect(page.getByTestId('media-item-1')).toHaveCount(0)

    // 9. Update price and save
    await page.getByTestId('prop-price-input').fill('9200000')
    await expect(page.getByTestId('prop-price-preview')).toContainText('₹92 Lakh')
    await page.getByTestId('property-form-submit').click()
    await expect(page.getByTestId('property-save-success')).toBeVisible()

    // 10. Reload and verify persistence
    await page.reload()
    await expect(page.getByTestId('prop-price-input')).toHaveValue('9200000')
    await expect(page.getByTestId('media-item-0')).toContainText('Sunset Balcony View')
    await expect(page.getByTestId('media-cover-badge-0')).toBeVisible()
    await expect(page.getByTestId('media-item-1')).toHaveCount(0)

    // 11. Verify immutable audit logs for Sanjay Singh exist in Postgres
    const { data: propAudits } = await serviceClient
      .from('admin_audit_logs')
      .select('action, actor_name')
      .eq('entity_id', createdPropertyId ?? '')
    expect(propAudits?.some((r) => r.action === 'CREATE' && r.actor_name === 'Sanjay Singh')).toBe(
      true,
    )
    expect(propAudits?.some((r) => r.action === 'UPDATE' && r.actor_name === 'Sanjay Singh')).toBe(
      true,
    )

    const { data: mediaAudits } = await serviceClient
      .from('admin_audit_logs')
      .select('action, actor_name, entity_type')
      .eq('entity_type', 'property_media')
      .eq('actor_name', 'Sanjay Singh')
      .order('created_at', { ascending: false })
      .limit(10)

    expect(mediaAudits?.some((r) => r.action === 'MEDIA_UPLOAD')).toBe(true)
    expect(mediaAudits?.some((r) => r.action === 'MEDIA_DELETE')).toBe(true)
  })
})
