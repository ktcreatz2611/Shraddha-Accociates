import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test.describe('Smoke — Home Page', () => {
  test('page loads and shows Shraddha Associates heading', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByTestId('home-page')).toBeVisible()
    await expect(page.getByRole('heading', { name: /shraddha associates/i })).toBeVisible()
  })

  test('page title is correct', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveTitle(/shraddha associates/i)
  })

  test('unknown route shows 404 page', async ({ page }) => {
    await page.goto('/this-route-does-not-exist')
    await expect(page.getByTestId('not-found-page')).toBeVisible()
    await expect(page.getByRole('heading', { name: /404/i })).toBeVisible()
  })

  test('home page has no critical accessibility violations', async ({ page }) => {
    await page.goto('/')
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze()
    expect(results.violations).toHaveLength(0)
  })
})
