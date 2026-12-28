import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'

const PARTNER_EMAIL = 'nareshkumareldeco@gmail.com'
const PARTNER_PASSWORD = 'DevPartner!2026'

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
  const metrics = await page.evaluate(() => {
    const innerWidth = window.innerWidth
    const scrollWidth = document.documentElement.scrollWidth
    const offenders: string[] = []
    if (scrollWidth > innerWidth) {
      for (const el of document.querySelectorAll('*')) {
        const rect = el.getBoundingClientRect()
        if (rect.right > innerWidth + 1 && rect.width > 0) {
          offenders.push(
            `${el.tagName.toLowerCase()}[data-testid="${el.getAttribute('data-testid') ?? ''}"] right=${String(Math.round(rect.right))} width=${String(Math.round(rect.width))} text=${JSON.stringify(el.textContent.slice(0, 60))}`,
          )
        }
        if (offenders.length >= 5) break
      }
    }
    return { scrollWidth, innerWidth, offenders }
  })
  expect(
    metrics.scrollWidth,
    `${contextLabel} horizontal overflow (${String(metrics.scrollWidth)} > ${String(metrics.innerWidth)}): ${metrics.offenders.join(' | ')}`,
  ).toBeLessThanOrEqual(metrics.innerWidth)
}

async function signIn(page: Page) {
  await page.goto('/admin/login')
  await expect(page.getByTestId('admin-login-route')).toBeVisible()
  await page.getByLabel(/email address/i).fill(PARTNER_EMAIL)
  await page.getByLabel(/^password/i).fill(PARTNER_PASSWORD)
  await page.getByTestId('login-submit-button').click()
  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByTestId('admin-route')).toBeVisible()
}

const ADMIN_ROUTES = [
  { path: '/admin', readyTestId: 'admin-route' },
  { path: '/admin/properties', readyTestId: 'admin-properties-route' },
  { path: '/admin/messages', readyTestId: 'admin-messages-route' },
  { path: '/admin/team', readyTestId: 'admin-team-route' },
] as const

test.describe('Step 9 Hardening — Authenticated Admin Accessibility & Mobile Overflow (Local)', () => {
  test('all admin routes pass axe WCAG AA (Light & Dark) and 390x844 overflow checks', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await signIn(page)

    for (const route of ADMIN_ROUTES) {
      // Ensure Light theme first
      await page.evaluate(() => {
        window.localStorage.setItem('shraddha-theme', 'light')
      })
      await page.goto(route.path)
      await expect(page.getByTestId(route.readyTestId)).toBeVisible()
      await page.waitForLoadState('networkidle')
      await expect(page.locator('html')).not.toHaveClass(/dark/)
      await waitForThemeSettled(page)
      await assertNoCriticalOrSeriousAxe(page, `${route.path} desktop light`)

      // Toggle Dark theme
      await page.getByTestId('theme-toggle').first().click()
      await expect(page.locator('html')).toHaveClass(/dark/)
      await waitForThemeSettled(page)
      await assertNoCriticalOrSeriousAxe(page, `${route.path} desktop dark`)

      // Mobile 390x844 horizontal overflow check (Dark)
      await page.setViewportSize({ width: 390, height: 844 })
      await waitForThemeSettled(page)
      await assertNoHorizontalOverflow(page, `${route.path} mobile dark`)

      // Mobile 390x844 horizontal overflow check (Light)
      await page.evaluate(() => {
        window.localStorage.setItem('shraddha-theme', 'light')
      })
      await page.goto(route.path)
      await expect(page.getByTestId(route.readyTestId)).toBeVisible()
      await page.waitForLoadState('networkidle')
      await expect(page.locator('html')).not.toHaveClass(/dark/)
      await waitForThemeSettled(page)
      await assertNoHorizontalOverflow(page, `${route.path} mobile light`)

      // Reset to desktop for next route
      await page.setViewportSize({ width: 1280, height: 800 })
    }
  })
})
