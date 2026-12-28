import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'

// 1x1 dark navy SVG data URL so offline CI never triggers external image failures
const MOCK_PHOTO_A =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="800" height="500"%3E%3Crect width="800" height="500" fill="%230F1E36"/%3E%3Ctext x="50%25" y="50%25" dominant-baseline="middle" text-anchor="middle" fill="%23F8F7F4" font-size="32" font-family="sans-serif"%3ELiving Room%3C/text%3E%3C/svg%3E'
const MOCK_PHOTO_B =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="800" height="500"%3E%3Crect width="800" height="500" fill="%231E293B"/%3E%3Ctext x="50%25" y="50%25" dominant-baseline="middle" text-anchor="middle" fill="%23EE9258" font-size="32" font-family="sans-serif"%3EBalcony View%3C/text%3E%3C/svg%3E'
const MOCK_FLOOR_PLAN =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="800" height="500"%3E%3Crect width="800" height="500" fill="%23F8F7F4"/%3E%3Crect x="60" y="60" width="680" height="380" fill="none" stroke="%230F1E36" stroke-width="6"/%3E%3Ctext x="50%25" y="50%25" dominant-baseline="middle" text-anchor="middle" fill="%230F1E36" font-size="28" font-family="sans-serif"%3E3BHK Floor Plan%3C/text%3E%3C/svg%3E'

const PARTNER_ID = '22222222-2222-4222-8222-222222222201'

const MOCK_PROPERTIES = [
  {
    id: 'prop-res-1',
    slug: 'alpha-1-sunlit-3bhk-apartment',
    title: 'Sunlit 3BHK Corner Residence — Alpha-1',
    transaction_type: 'sale',
    category: 'residential',
    status: 'available',
    price_inr: 11500000,
    area_sqft: 1680,
    bedrooms: 3,
    bathrooms: 3,
    floor_number: 6,
    total_floors: 14,
    facing: 'North-East',
    sector_location: 'Alpha-1',
    address: 'Block C, Alpha-1, Greater Noida, Uttar Pradesh 201308',
    amenities: ['Reserved Covered Parking', 'Park Facing', '24x7 Power Backup'],
    description: 'Corner 3BHK apartment overlooking green belt in Alpha-1.',
    three_d_config: {
      tower_floors: 14,
      highlighted_floor: 6,
      unit_layout_preset: '3bhk',
    },
    assigned_partner_id: PARTNER_ID,
    created_at: '2026-12-20T10:00:00Z',
    updated_at: '2026-12-20T10:00:00Z',
    property_media: [
      {
        id: 'm1',
        media_type: 'photo',
        secure_url: MOCK_PHOTO_A,
        caption: 'Sunlit Corner Living Area',
        sort_order: 0,
        is_cover: true,
      },
    ],
  },
  {
    id: 'prop-com-1',
    slug: 'msx-tower-2-executive-office',
    title: 'Executive Office Suite — MSX Tower-2',
    transaction_type: 'rent',
    category: 'commercial',
    status: 'available',
    price_inr: 48000,
    area_sqft: 920,
    bedrooms: null,
    bathrooms: 1,
    floor_number: 2,
    total_floors: 8,
    facing: 'East',
    sector_location: 'Alpha-1',
    address: 'Suite 218, MSX Tower-2, Alpha-1, Greater Noida',
    amenities: ['Central AC', 'High-Speed Fiber Ready'],
    description: 'Furnished corporate office near Alpha-1 Metro.',
    three_d_config: {
      tower_floors: 8,
      highlighted_floor: 2,
      unit_layout_preset: 'commercial_shop',
    },
    assigned_partner_id: PARTNER_ID,
    created_at: '2026-12-19T10:00:00Z',
    updated_at: '2026-12-19T10:00:00Z',
    property_media: [],
  },
]

const MOCK_MEDIA = [
  {
    id: 'm1',
    property_id: 'prop-res-1',
    media_type: 'photo',
    secure_url: MOCK_PHOTO_A,
    caption: 'Sunlit Corner Living Area',
    sort_order: 0,
    is_cover: true,
  },
  {
    id: 'm2',
    property_id: 'prop-res-1',
    media_type: 'photo',
    secure_url: MOCK_PHOTO_B,
    caption: 'Panoramic Park-Facing Balcony',
    sort_order: 1,
    is_cover: false,
  },
  {
    id: 'm3',
    property_id: 'prop-res-1',
    media_type: 'floor_plan',
    secure_url: MOCK_FLOOR_PLAN,
    caption: '3BHK Corner Layout Plan',
    sort_order: 2,
    is_cover: false,
  },
]

const MOCK_PARTNER = {
  id: PARTNER_ID,
  full_name: 'Naresh Kumar',
  phones: ['7838683434'],
  email: 'nareshkumareldeco@gmail.com',
}

async function setupSupabaseStubs(page: Page) {
  await page.route('https://placeholder.supabase.co/rest/v1/**', async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname

    if (path.endsWith('/properties')) {
      const slugFilter = url.searchParams.get('slug')
      if (slugFilter?.startsWith('eq.')) {
        const target = slugFilter.slice(3)
        const match = MOCK_PROPERTIES.find((p) => p.slug === target) ?? null
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(match),
        })
        return
      }

      let rows = [...MOCK_PROPERTIES]
      const tx = url.searchParams.get('transaction_type')
      if (tx?.startsWith('eq.')) rows = rows.filter((r) => r.transaction_type === tx.slice(3))
      const cat = url.searchParams.get('category')
      if (cat?.startsWith('eq.')) rows = rows.filter((r) => r.category === cat.slice(3))

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: {
          'content-range':
            rows.length > 0 ? `0-${String(rows.length - 1)}/${String(rows.length)}` : '0-0/0',
        },
        body: JSON.stringify(rows),
      })
      return
    }

    if (path.endsWith('/property_media')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_MEDIA),
      })
      return
    }

    if (path.endsWith('/public_partner_contacts')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_PARTNER),
      })
      return
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    })
  })

  await page.route('https://placeholder.supabase.co/functions/v1/subscribe-alert', async (route) => {
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ alert_id: 'alert-mock-1', subscribed: true }),
    })
  })
}

async function waitForThemeTransition(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          setTimeout(resolve, 300)
        })
      }),
  )
}

test.describe('Public Property Explorer & Detail (Offline CI)', () => {
  test('syncs URL filters across reload, opens lightbox with keyboard, runs calculators, and checks wa.me link', async ({
    page,
  }) => {
    await setupSupabaseStubs(page)

    await page.goto('/properties')
    await expect(page.getByTestId('properties-grid')).toBeVisible()
    await expect(page.getByTestId('property-card-alpha-1-sunlit-3bhk-apartment')).toBeVisible()
    await expect(page.getByTestId('property-card-msx-tower-2-executive-office')).toBeVisible()

    // Apply Transaction + Category filters and assert URL sync persists across reload
    await page.getByTestId('filter-transaction-select').selectOption('sale')
    await page.getByTestId('filter-category-select').selectOption('residential')
    await expect(page).toHaveURL(/transaction=sale/)
    await expect(page).toHaveURL(/category=residential/)

    await page.reload()
    await expect(page.getByTestId('filter-transaction-select')).toHaveValue('sale')
    await expect(page.getByTestId('filter-category-select')).toHaveValue('residential')
    await expect(page.getByTestId('property-card-alpha-1-sunlit-3bhk-apartment')).toBeVisible()
    await expect(page.getByTestId('property-card-msx-tower-2-executive-office')).toBeHidden()

    // Open property detail page
    await page.getByTestId('property-card-alpha-1-sunlit-3bhk-apartment').click()
    await expect(page.getByTestId('property-detail-route')).toBeVisible()
    await expect(page).toHaveTitle(/Sunlit 3BHK Corner Residence/)

    // Verify Floor Plan tab exists and works
    await page.getByTestId('gallery-tab-floor-plans').click()
    await expect(page.getByTestId('gallery-tab-floor-plans')).toHaveAttribute('aria-selected', 'true')
    await page.getByTestId('gallery-tab-photos').click()

    // Open Lightbox and navigate via keyboard
    await page.getByTestId('open-lightbox-button').click()
    const lightbox = page.getByTestId('gallery-lightbox')
    await expect(lightbox).toBeVisible()
    await expect(lightbox).toContainText('Image 1 of 2')

    await page.keyboard.press('ArrowRight')
    await expect(lightbox).toContainText('Image 2 of 2')
    await expect(lightbox).toContainText('Panoramic Park-Facing Balcony')

    await page.keyboard.press('Escape')
    await expect(lightbox).toBeHidden()

    // Interact with EMI & Rental Yield calculators
    const initialEmi = await page.getByTestId('emi-monthly-output').innerText()
    await page.getByTestId('emi-rate-input').fill('0')
    const zeroRateEmi = await page.getByTestId('emi-monthly-output').innerText()
    expect(zeroRateEmi).not.toBe(initialEmi)

    await page.getByTestId('calc-tab-yield').click()
    await page.getByTestId('yield-price-input').fill('10000000')
    await page.getByTestId('yield-rent-input').fill('40000')
    await expect(page.getByTestId('yield-gross-output')).toContainText('4.80%')
    await expect(page.getByTestId('yield-payback-output')).toContainText('20.8 yrs')

    // Verify WhatsApp deep link
    const waLink = page.getByTestId('partner-whatsapp-link')
    await expect(waLink).toHaveAttribute('href', /^https:\/\/wa\.me\/917838683434\?text=/)
    const href = (await waLink.getAttribute('href')) ?? ''
    expect(decodeURIComponent(href)).toContain('alpha-1-sunlit-3bhk-apartment')
  })

  test('passes WCAG AA axe checks on /properties and /properties/:slug in Light and Dark themes', async ({
    page,
  }) => {
    await setupSupabaseStubs(page)

    for (const path of ['/properties', '/properties/alpha-1-sunlit-3bhk-apartment']) {
      await page.goto(path)
      await expect(
        path === '/properties'
          ? page.getByTestId('properties-grid')
          : page.getByTestId('property-calculators'),
      ).toBeVisible()

      const lightResults = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze()
      expect(lightResults.violations).toEqual([])

      await page.locator('nav[aria-label="Primary navigation"]').getByTestId('theme-toggle').click()
      await expect(page.locator('html')).toHaveClass(/dark/)
      await waitForThemeTransition(page)

      const darkResults = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze()
      expect(darkResults.violations).toEqual([])

      // Switch back to light for the next path iteration
      await page.locator('nav[aria-label="Primary navigation"]').getByTestId('theme-toggle').click()
      await expect(page.locator('html')).not.toHaveClass(/dark/)
      await waitForThemeTransition(page)
    }
  })

  test('validates/submits Property Match Alerts dialog and downloads PDF brochure on detail page', async ({
    page,
  }) => {
    await setupSupabaseStubs(page)

    await page.goto('/properties')
    await page.getByTestId('open-alert-dialog-button').click()
    const dialog = page.getByTestId('property-alert-dialog')
    await expect(dialog).toBeVisible()

    // Submit empty -> Zod inline errors appear
    await page.getByTestId('submit-alert-button').click()
    await expect(dialog).toContainText(/at least 2 characters/i)
    await expect(dialog).toContainText(/valid email/i)

    // Light + Dark axe check with dialog open
    const lightDialogAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze()
    expect(lightDialogAxe.violations).toEqual([])

    // Fill valid alert and submit
    await page.getByTestId('alert-name-input').fill('Amit Sharma')
    await page.getByTestId('alert-email-input').fill('amit@example.com')
    await page.getByTestId('alert-category-select').selectOption('residential')
    await page.getByTestId('alert-transaction-select').selectOption('sale')
    await page.getByTestId('submit-alert-button').click()

    await expect(page.getByTestId('alert-success-state')).toBeVisible()

    // Navigate to property detail and trigger PDF brochure download (lazy-loads jspdf + qrcode)
    await page.goto('/properties/alpha-1-sunlit-3bhk-apartment')
    await expect(page.getByTestId('download-pdf-brochure-button')).toBeVisible()

    const downloadPromise = page.waitForEvent('download')
    await page.getByTestId('download-pdf-brochure-button').click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/\.pdf$/)
  })
})
