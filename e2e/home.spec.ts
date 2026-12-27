import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.describe('Homepage & Design System', () => {
  test.beforeEach(async ({ page }) => {
    // Intercept placeholder Supabase REST requests in offline CI so Featured Listings degrades cleanly with zero console errors
    await page.route('https://placeholder.supabase.co/rest/v1/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'content-range': '0-0/0' },
        body: JSON.stringify([]),
      })
    })
  })

  test('renders hero, verified office address, and all 3 partner contacts with zero console/page errors', async ({
    page,
  }) => {
    const consoleErrors: string[] = []
    const pageErrors: string[] = []

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text())
      }
    })
    page.on('pageerror', (err) => {
      pageErrors.push(err.message)
    })

    await page.goto('/')

    const main = page.getByTestId('home-route')
    await expect(main).toBeVisible()
    await expect(page.getByTestId('hero-3d-stage')).toBeVisible()
    await expect(main.getByRole('link', { name: /explore properties/i })).toBeVisible()
    await expect(main.getByRole('link', { name: /schedule a visit/i })).toBeVisible()

    // Verified office & founding partners in footer/spotlight
    const footer = page.locator('footer')
    await expect(footer).toContainText('Office No. 216, 2nd Floor, MSX Tower-2, Alpha-1, Greater Noida')
    await expect(footer).toContainText('Naresh Kumar')
    await expect(footer).toContainText('7838683434')
    await expect(footer).toContainText('Sanjay Singh')
    await expect(footer).toContainText('9899009222')
    await expect(footer).toContainText('9899668626')
    await expect(footer).toContainText('Rahul Kumar')
    await expect(footer).toContainText('7903450833')

    // Keyboard floor selector updates live panel
    await page.getByTestId('zone-btn-podium').click()
    await expect(page.getByTestId('zone-info-panel')).toContainText('Commercial Retail Podium')

    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])
  })

  test('switches Light and Dark themes, persists across reload, and passes WCAG AA axe checks in both', async ({
    page,
  }) => {
    await page.goto('/')

    // Verify Light theme axe audit
    await expect(page.locator('html')).not.toHaveClass(/dark/)
    const lightAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze()
    expect(lightAxe.violations).toEqual([])

    // Toggle to Dark theme
    await page.locator('nav[aria-label="Primary navigation"]').getByTestId('theme-toggle').click()
    await expect(page.locator('html')).toHaveClass(/dark/)

    // Verify Dark theme persists on reload without FOUC
    await page.reload()
    await expect(page.locator('html')).toHaveClass(/dark/)

    const darkAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze()
    expect(darkAxe.violations).toEqual([])
  })

  test('opens and closes accessible mobile navigation drawer at 390x844', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')

    const menuBtn = page.getByTestId('mobile-menu-button')
    await expect(menuBtn).toBeVisible()
    await menuBtn.click()

    const drawer = page.getByTestId('mobile-nav-drawer')
    await expect(drawer).toBeVisible()
    await expect(drawer.getByRole('link', { name: 'Properties' })).toBeVisible()
    await expect(drawer.getByRole('link', { name: 'Contact' })).toBeVisible()

    // Dismiss with Escape key
    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()
  })
})
