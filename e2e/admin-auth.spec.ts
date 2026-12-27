import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.describe('Admin Auth (Offline E2E)', () => {
  test('redirects unauthenticated visitors from /admin, /admin/properties, /admin/properties/new, /admin/messages, and /admin/team to /admin/login', async ({
    page,
  }) => {
    for (const route of [
      '/admin',
      '/admin/properties',
      '/admin/properties/new',
      '/admin/messages',
      '/admin/team',
    ]) {
      await page.goto(route)
      await expect(page).toHaveURL(/\/admin\/login$/)
      await expect(page.getByTestId('admin-login-route')).toBeVisible()
    }
  })

  test('renders login form with Zod inline validation errors and Back to Public Website link', async ({
    page,
  }) => {
    await page.goto('/admin/login')

    await expect(page.getByRole('heading', { name: 'Admin Login' })).toBeVisible()
    await expect(page.getByRole('link', { name: /back to public website/i })).toHaveAttribute(
      'href',
      '/',
    )

    // Submit empty form -> inline validation errors
    await page.getByTestId('login-submit-button').click()
    await expect(page.getByText('Email address is required.')).toBeVisible()
    await expect(page.getByText('Password is required.')).toBeVisible()

    // Invalid email -> email format error
    await page.getByLabel(/email address/i).fill('invalid-email')
    await page.getByLabel(/^password/i).fill('SomePassword!1')
    await page.getByTestId('login-submit-button').click()
    await expect(page.getByText('Enter a valid email address.')).toBeVisible()
  })

  test('passes WCAG AA axe accessibility audit on /admin/login in Light and Dark themes', async ({
    page,
  }) => {
    await page.goto('/admin/login')
    await expect(page.getByTestId('admin-login-route')).toBeVisible()

    const lightAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze()
    expect(lightAxe.violations).toEqual([])

    await page.getByTestId('theme-toggle').click()
    await expect(page.locator('html')).toHaveClass(/dark/)

    // Wait for CSS `transition-colors` (150ms) to finish before axe samples computed colors.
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

    const darkAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze()
    expect(darkAxe.violations).toEqual([])
  })
})
