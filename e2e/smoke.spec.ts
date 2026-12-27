import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.describe('Smoke — Router', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('https://placeholder.supabase.co/rest/v1/**', async (route) => {
      const accept = route.request().headers().accept ?? ''
      const isSingleObject = accept.includes('application/vnd.pgrst.object+json')
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'content-range': '0-0/0' },
        body: isSingleObject ? 'null' : '[]',
      })
    })
  })

  const routes = [
    { path: '/', testId: 'home-route', heading: /modern homes/i },
    { path: '/properties', testId: 'properties-route', heading: /properties/i },
    { path: '/properties/test-slug', testId: 'property-not-found', heading: /property not found/i },
    { path: '/contact', testId: 'contact-route', heading: /contact/i },
    { path: '/admin/login', testId: 'admin-login-route', heading: /admin login/i },
    { path: '/admin', testId: 'admin-login-route', heading: /admin login/i },
  ]

  for (const route of routes) {
    test(`${route.path} renders correct placeholder`, async ({ page }) => {
      await page.goto(route.path)
      await expect(page.getByTestId(route.testId)).toBeVisible()
      await expect(page.getByRole('heading', { name: route.heading, level: 1 })).toBeVisible()
    })
  }

  test('unknown path shows 404 page', async ({ page }) => {
    await page.goto('/this-route-does-not-exist')
    await expect(page.getByTestId('not-found-route')).toBeVisible()
    await expect(page.getByRole('heading', { name: /404/i })).toBeVisible()
  })

  test('all pages have no critical accessibility violations', async ({ page }) => {
    for (const route of routes) {
      await page.goto(route.path)
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze()
      expect(results.violations).toHaveLength(0)
    }
    // Also test 404
    await page.goto('/this-route-does-not-exist')
    const results404 = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze()
    expect(results404.violations).toHaveLength(0)
  })
})
