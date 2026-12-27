import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.describe('Smoke — Router', () => {
  const routes = [
    { path: '/', testId: 'home-route', heading: /home/i },
    { path: '/properties', testId: 'properties-route', heading: /properties/i },
    { path: '/properties/test-slug', testId: 'property-detail-route', heading: /property detail/i },
    { path: '/contact', testId: 'contact-route', heading: /contact/i },
    { path: '/admin/login', testId: 'admin-login-route', heading: /admin login/i },
    { path: '/admin', testId: 'admin-login-route', heading: /admin login/i },
  ]

  for (const route of routes) {
    test(`${route.path} renders correct placeholder`, async ({ page }) => {
      await page.goto(route.path)
      await expect(page.getByTestId(route.testId)).toBeVisible()
      await expect(page.getByRole('heading', { name: route.heading })).toBeVisible()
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
