import { expect, test } from '@playwright/test'

test.describe('Public Property Explorer & Calculators (Local Supabase Full-Stack)', () => {
  test('renders published listings on / and /properties, hides draft slug, syncs URL filters, and loads partner wa.me + EMI calculator', async ({
    page,
  }) => {
    // 1. Homepage Featured Listings strip pulls real seeded available properties
    await page.goto('/')
    await expect(page.getByTestId('featured-properties-grid')).toBeVisible({ timeout: 15_000 })
    await expect(
      page
        .getByTestId('featured-properties-grid')
        .getByTestId('property-card-alpha-1-sunlit-3bhk-apartment'),
    ).toBeVisible()
    // Seeded draft MUST NOT appear on homepage
    await expect(
      page.getByTestId('property-card-gamma-2-upcoming-villa-draft'),
    ).toHaveCount(0)

    // 2. Navigate to /properties explorer
    await page.goto('/properties')
    await expect(page.getByTestId('properties-grid')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByTestId('property-card-alpha-1-sunlit-3bhk-apartment')).toBeVisible()
    await expect(page.getByTestId('property-card-msx-tower-2-executive-office-suite')).toBeVisible()
    await expect(page.getByTestId('property-card-ecotech-iii-industrial-plot-2000-sqm')).toBeVisible()

    // Seeded draft MUST NOT appear in public explorer
    await expect(
      page.getByTestId('property-card-gamma-2-upcoming-villa-draft'),
    ).toHaveCount(0)

    // 3. Direct access to draft slug must show Not Found
    await page.goto('/properties/gamma-2-upcoming-villa-draft')
    await expect(page.getByTestId('property-not-found')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('heading', { name: /property not found/i })).toBeVisible()

    // 4. Filter by Category + Transaction and verify URL params survive reload
    await page.goto('/properties')
    await expect(page.getByTestId('properties-grid')).toBeVisible({ timeout: 15_000 })
    await page.getByTestId('filter-category-select').selectOption('residential')
    await page.getByTestId('filter-transaction-select').selectOption('sale')
    await expect(page).toHaveURL(/category=residential/)
    await expect(page).toHaveURL(/transaction=sale/)

    await page.reload()
    await expect(page.getByTestId('filter-category-select')).toHaveValue('residential')
    await expect(page.getByTestId('filter-transaction-select')).toHaveValue('sale')
    await expect(page.getByTestId('property-card-alpha-1-sunlit-3bhk-apartment')).toBeVisible()
    await expect(page.getByTestId('property-card-msx-tower-2-executive-office-suite')).toHaveCount(0)

    // 5. Open published property detail page
    await page.getByTestId('property-card-alpha-1-sunlit-3bhk-apartment').click()
    await expect(page.getByTestId('property-detail-route')).toBeVisible({ timeout: 15_000 })
    await expect(
      page.getByRole('heading', { name: /Sunlit 3BHK Corner Residence — Alpha-1/i, level: 1 }),
    ).toBeVisible()

    // Verify assigned partner from public_partner_contacts + wa.me link
    const partnerCard = page.getByTestId('partner-contact-card')
    await expect(partnerCard).toContainText('Naresh Kumar')
    await expect(partnerCard.getByTestId('partner-whatsapp-link')).toHaveAttribute(
      'href',
      /^https:\/\/wa\.me\/917838683434\?text=/,
    )

    // Verify EMI calculator dynamically updates
    const emiOutput = page.getByTestId('emi-monthly-output')
    await expect(emiOutput).toBeVisible()
    const beforeEmi = await emiOutput.innerText()
    await page.getByTestId('emi-rate-input').fill('10.5')
    await expect(emiOutput).not.toHaveText(beforeEmi)

    // Verify lazy 3D viewer renders (Tower or Fallback depending on headless WebGL)
    await expect(page.getByTestId('property-3d-viewer')).toBeVisible({ timeout: 15_000 })
  })
})
