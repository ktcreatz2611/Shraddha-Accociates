import { expect, type Page, test } from '@playwright/test'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/types/database'

import {
  ensureManageAdminFunction,
  getLocalSupabaseCredentials,
} from '../tests/db/local-supabase'

const SUPER_ADMIN_EMAIL = 'nareshkumareldeco@gmail.com'
const SUPER_ADMIN_PASSWORD = 'DevPartner!2026'

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/admin/login')
  await expect(page.getByTestId('admin-login-route')).toBeVisible()
  await page.getByLabel(/email address/i).fill(email)
  await page.getByLabel(/^password/i).fill(password)
  await page.getByTestId('login-submit-button').click()
}

test.describe('Full-Stack Multi-Admin Auth & Team Lifecycle', () => {
  test.describe.configure({ mode: 'serial' })

  let serviceClient: SupabaseClient<Database>
  let stopEdgeFn: () => void = () => {
    // No-op until initialized in beforeAll.
  }
  const createdUserIds: string[] = []
  let createdPartnerEmail: string | null = null

  test.beforeAll(async () => {
    const creds = getLocalSupabaseCredentials()
    serviceClient = createClient<Database>(creds.API_URL, creds.SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
    const edge = await ensureManageAdminFunction(creds.API_URL)
    stopEdgeFn = edge.stop
  })

  test.afterAll(async () => {
    try {
      if (createdPartnerEmail) {
        const { data: leftover } = await serviceClient
          .from('admin_profiles')
          .select('user_id')
          .eq('email', createdPartnerEmail)
          .maybeSingle()
        if (leftover?.user_id && !createdUserIds.includes(leftover.user_id)) {
          createdUserIds.push(leftover.user_id)
        }
      }
      for (const userId of createdUserIds) {
        await serviceClient.auth.admin.deleteUser(userId)
      }
    } finally {
      stopEdgeFn()
    }
  })

  test('Naresh creates a partner_admin, partner sees read-only /admin/team, Naresh deactivates them, deactivated login is blocked', async ({
    page,
  }) => {
    const suffix = `${String(Date.now())}-${Math.random().toString(36).slice(2, 6)}`
    const partnerName = `E2E Partner ${suffix}`
    const partnerEmail = `e2e-partner-${suffix}@shraddha.test`
    createdPartnerEmail = partnerEmail
    const partnerPassword = `E2ePartner!${suffix}`
    const partnerPhone = '9811223344'

    // 1. Log in as seeded super_admin (Naresh Kumar)
    await signIn(page, SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD)
    await expect(page).toHaveURL(/\/admin$/)
    await expect(page.getByTestId('admin-route')).toBeVisible()
    await expect(page.getByTestId('admin-topbar-name')).toHaveText('Naresh Kumar')
    await expect(page.getByTestId('admin-topbar-role')).toContainText('Super Admin')

    // 2. Navigate to /admin/team and create a new partner_admin
    await page.getByRole('link', { name: 'Partner Team', exact: true }).click()
    await expect(page).toHaveURL(/\/admin\/team$/)
    await expect(page.getByTestId('admin-team-route')).toBeVisible()
    await expect(page.getByTestId('admin-row-nareshkumareldeco@gmail.com')).toBeVisible()
    await expect(page.getByTestId('admin-row-spsanjaygaur@gmail.com')).toBeVisible()
    await expect(page.getByTestId('admin-row-rahuljumar@gmail.com')).toBeVisible()

    await page.getByTestId('add-admin-button').click()
    const createDialog = page.getByTestId('create-admin-dialog')
    await expect(createDialog).toBeVisible()
    await createDialog.getByLabel(/full name/i).fill(partnerName)
    await createDialog.getByLabel(/email address/i).fill(partnerEmail)
    await createDialog.getByLabel(/phone number/i).fill(partnerPhone)
    await createDialog.getByLabel(/role/i).selectOption('partner_admin')
    await createDialog.getByRole('textbox', { name: /initial password/i }).fill(partnerPassword)
    await createDialog.getByTestId('admin-form-submit').click()

    await expect(page.getByTestId('admin-team-feedback')).toContainText(partnerName)
    await expect(page.getByTestId(`admin-row-${partnerEmail}`)).toBeVisible()

    // Track created user_id immediately so afterAll cleans it up even if later assertions fail
    const { data: createdProfile } = await serviceClient
      .from('admin_profiles')
      .select('user_id')
      .eq('email', partnerEmail)
      .single()
    if (createdProfile?.user_id) {
      createdUserIds.push(createdProfile.user_id)
    }

    // 3. Sign out as Naresh Kumar
    await page.getByTestId('admin-signout-button').click()
    await expect(page).toHaveURL(/\/admin\/login$/)

    // 4. Sign in as the new partner_admin and confirm read-only /admin/team
    // (Sign-out from /admin/team preserves return path via AdminGuard, landing on /admin/team or /admin)
    await signIn(page, partnerEmail, partnerPassword)
    await expect(page).toHaveURL(/\/admin(\/team)?$/)
    await expect(page.getByTestId('admin-topbar-name')).toHaveText(partnerName)
    await expect(page.getByTestId('admin-topbar-role')).toContainText('Partner Admin')

    if (!page.url().endsWith('/admin/team')) {
      await page.getByRole('link', { name: 'Partner Team', exact: true }).click()
    }
    await expect(page).toHaveURL(/\/admin\/team$/)
    await expect(page.getByTestId(`admin-row-${partnerEmail}`)).toBeVisible()
    await expect(page.getByText(/read-only partner directory/i)).toBeVisible()
    await expect(page.getByTestId('add-admin-button')).toHaveCount(0)
    await expect(page.getByTestId(`edit-admin-${partnerEmail}`)).toHaveCount(0)
    await expect(page.getByTestId(`toggle-active-${partnerEmail}`)).toHaveCount(0)

    // 5. Sign out and sign back in as Naresh Kumar to deactivate the new partner
    await page.getByTestId('admin-signout-button').click()
    await expect(page).toHaveURL(/\/admin\/login$/)

    await signIn(page, SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD)
    await expect(page).toHaveURL(/\/admin(\/team)?$/)
    if (!page.url().endsWith('/admin/team')) {
      await page.getByRole('link', { name: 'Partner Team', exact: true }).click()
    }
    await expect(page.getByTestId(`admin-row-${partnerEmail}`)).toBeVisible()

    await page.getByTestId(`toggle-active-${partnerEmail}`).click()
    const confirmDialog = page.getByTestId('confirm-toggle-active-dialog')
    await expect(confirmDialog).toBeVisible()
    await confirmDialog.getByTestId('confirm-toggle-active-button').click()

    await expect(page.getByTestId('admin-team-feedback')).toContainText('Deactivated')
    await expect(page.getByTestId(`admin-row-${partnerEmail}`)).toContainText('Inactive')

    // 6. Sign out and verify the deactivated partner is immediately blocked from signing in
    await page.getByTestId('admin-signout-button').click()
    await expect(page).toHaveURL(/\/admin\/login$/)

    await signIn(page, partnerEmail, partnerPassword)
    await expect(page.getByTestId('login-error-alert')).toContainText(
      /account inactive or unauthorized/i,
    )
    await expect(page).toHaveURL(/\/admin\/login$/)
  })
})
