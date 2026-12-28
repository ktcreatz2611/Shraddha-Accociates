import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'

const MOCK_PHOTO =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="800" height="500"%3E%3Crect width="800" height="500" fill="%230F1E36"/%3E%3Ctext x="50%25" y="50%25" dominant-baseline="middle" text-anchor="middle" fill="%23F8F7F4" font-size="28" font-family="sans-serif"%3EShraddha Residence%3C/text%3E%3C/svg%3E'

const PARTNER_ID = '22222222-2222-4222-8222-222222222201'

const MOCK_PARTNERS = [
  {
    id: PARTNER_ID,
    full_name: 'Naresh Kumar',
    phones: ['7838683434'],
    email: 'nareshkumareldeco@gmail.com',
  },
  {
    id: '22222222-2222-4222-8222-222222222202',
    full_name: 'Sanjay Singh',
    phones: ['9899009222', '9899668626'],
    email: 'spsanjaygaur@gmail.com',
  },
  {
    id: '22222222-2222-4222-8222-222222222203',
    full_name: 'Rahul Kumar',
    phones: ['7903450833'],
    email: 'rahuljumar@gmail.com',
  },
]

const MOCK_PROPERTY = {
  id: 'prop-harden-1',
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
  is_stale_flagged: false,
  created_at: '2026-12-20T10:00:00Z',
  updated_at: '2026-12-20T10:00:00Z',
  property_media: [
    {
      id: 'm1',
      media_type: 'photo',
      secure_url: MOCK_PHOTO,
      caption: 'Sunlit Corner Living Area',
      sort_order: 0,
      is_cover: true,
    },
  ],
}

const MOCK_MEDIA = [
  {
    id: 'm1',
    property_id: 'prop-harden-1',
    media_type: 'photo',
    secure_url: MOCK_PHOTO,
    caption: 'Sunlit Corner Living Area',
    sort_order: 0,
    is_cover: true,
  },
]

async function waitForThemeSettled(page: Page) {
  await page.evaluate(async () => {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          resolve()
        })
      })
    })
    const animations = document.getAnimations()
    await Promise.allSettled(animations.map((animation) => animation.finished))
  })
}

async function setupSupabaseStubs(page: Page) {
  await page.route('https://placeholder.supabase.co/rest/v1/**', async (route) => {
    const url = new URL(route.request().url())
    const accept = route.request().headers().accept ?? ''
    const isSingle = accept.includes('application/vnd.pgrst.object+json')

    if (url.pathname.endsWith('/public_partner_contacts')) {
      const idFilter = url.searchParams.get('id')
      if (idFilter?.startsWith('eq.')) {
        const targetId = idFilter.slice(3)
        const match = MOCK_PARTNERS.find((p) => p.id === targetId) ?? null
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(isSingle ? match : match ? [match] : []),
        })
        return
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_PARTNERS),
      })
      return
    }

    if (url.pathname.endsWith('/property_media')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_MEDIA),
      })
      return
    }

    if (url.pathname.endsWith('/properties')) {
      const slugFilter = url.searchParams.get('slug')
      if (slugFilter?.startsWith('eq.')) {
        const targetSlug = slugFilter.slice(3)
        const match = targetSlug === MOCK_PROPERTY.slug ? MOCK_PROPERTY : null
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(isSingle ? match : match ? [match] : []),
        })
        return
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'content-range': '0-0/1' },
        body: JSON.stringify([MOCK_PROPERTY]),
      })
      return
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'content-range': '0-0/0' },
      body: isSingle ? 'null' : '[]',
    })
  })
}

async function assertNoCriticalOrSeriousAxe(page: Page, contextLabel: string) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  const serious = result.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  )
  expect(serious, `${contextLabel} axe violations`).toEqual([])
}

async function assertNoHorizontalOverflow(page: Page, contextLabel: string) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(
    metrics.scrollWidth,
    `${contextLabel} horizontal overflow (${String(metrics.scrollWidth)} > ${String(metrics.innerWidth)})`,
  ).toBeLessThanOrEqual(metrics.innerWidth)
}

const ROUTES = [
  { path: '/', readyTestId: 'home-route', hasPublicHeaderToggle: true },
  { path: '/properties', readyTestId: 'properties-route', hasPublicHeaderToggle: true },
  {
    path: '/properties/alpha-1-sunlit-3bhk-apartment',
    readyTestId: 'property-detail-route',
    hasPublicHeaderToggle: true,
  },
  { path: '/contact', readyTestId: 'contact-route', hasPublicHeaderToggle: true },
  { path: '/admin/login', readyTestId: 'admin-login-route', hasPublicHeaderToggle: false },
] as const

test.describe('Step 9 Hardening — Accessibility & Mobile Overflow Sweep (Offline CI)', () => {
  for (const route of ROUTES) {
    test(`${route.path} passes axe WCAG AA (Light & Dark) and 390x844 overflow checks`, async ({
      page,
    }) => {
      await setupSupabaseStubs(page)

      // Desktop Light + Dark axe checks
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.goto(route.path)
      await expect(page.getByTestId(route.readyTestId)).toBeVisible()
      await page.waitForLoadState('networkidle')
      await expect(page.locator('html')).not.toHaveClass(/dark/)
      await waitForThemeSettled(page)
      await assertNoCriticalOrSeriousAxe(page, `${route.path} desktop light`)

      const themeToggle = route.hasPublicHeaderToggle
        ? page.locator('nav[aria-label="Primary navigation"]').getByTestId('theme-toggle')
        : page.getByTestId('theme-toggle')
      await themeToggle.click()
      await expect(page.locator('html')).toHaveClass(/dark/)
      await waitForThemeSettled(page)
      await assertNoCriticalOrSeriousAxe(page, `${route.path} desktop dark`)

      // Mobile 390x844 horizontal overflow check (Dark then Light)
      await page.setViewportSize({ width: 390, height: 844 })
      await waitForThemeSettled(page)
      await assertNoHorizontalOverflow(page, `${route.path} mobile dark`)

      await page.evaluate(() => {
        window.localStorage.setItem('shraddha-theme', 'light')
      })
      await page.goto(route.path)
      await expect(page.getByTestId(route.readyTestId)).toBeVisible()
      await page.waitForLoadState('networkidle')
      await expect(page.locator('html')).not.toHaveClass(/dark/)
      await waitForThemeSettled(page)
      await assertNoHorizontalOverflow(page, `${route.path} mobile light`)
    })
  }
})
