import { readFile } from 'node:fs/promises'

import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'

const MOCK_PARTNERS = [
  {
    id: '22222222-2222-4222-8222-222222222201',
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

async function setupContactStubs(page: Page) {
  await page.route('https://placeholder.supabase.co/rest/v1/**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/public_partner_contacts')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_PARTNERS),
      })
      return
    }
    const accept = route.request().headers().accept ?? ''
    const isSingle = accept.includes('application/vnd.pgrst.object+json')
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: isSingle ? 'null' : '[]',
    })
  })

  await page.route('https://placeholder.supabase.co/functions/v1/submit-inquiry', async (route) => {
    const body = route.request().postDataJSON() as {
      inquiry_type?: string
      preferred_visit_at?: string | null
    }
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({
        inquiry_id: '77777777-7777-4777-8777-777777777701',
        assigned_partner: {
          full_name: 'Naresh Kumar',
          phones: ['7838683434'],
        },
        preferred_visit_at: body.preferred_visit_at ?? null,
        inquiry_type: body.inquiry_type ?? 'site_visit',
      }),
    })
  })
}

function futureDateTimeLocalValue(daysAhead = 3): string {
  const d = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000)
  d.setMinutes(0, 0, 0)
  d.setHours(11)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

test.describe('Contact & Site-Visit Scheduler (Offline CI)', () => {
  test('validates fields, submits site visit, shows assigned partner & WhatsApp link, and downloads valid .ics', async ({
    page,
  }) => {
    await setupContactStubs(page)

    await page.goto('/contact')
    await expect(page.getByTestId('contact-route')).toBeVisible()
    await expect(
      page.getByRole('heading', { name: /Contact Shraddha Associates/i, level: 1 }),
    ).toBeVisible()
    await expect(
      page.locator('[data-testid^="contact-partner-card-"]').first(),
    ).toContainText('Rahul Kumar')

    // Empty submit triggers inline validation errors
    await page.getByTestId('inquiry-submit-button').click()
    await expect(page.getByText(/full name/i).first()).toBeVisible()
    await expect(page.getByText(/valid 10-digit Indian mobile number/i)).toBeVisible()
    await expect(page.getByText(/preferred date and time for your site visit/i)).toBeVisible()

    // Fill valid site visit form
    await page.getByTestId('inquiry-name-input').fill('Ananya Sharma')
    await page.getByTestId('inquiry-phone-input').fill('+91 98765 43210')
    await page.getByTestId('inquiry-email-input').fill('ananya@example.com')
    await page.getByTestId('inquiry-visit-input').fill(futureDateTimeLocalValue(3))
    await page.getByTestId('inquiry-message-input').fill('Looking for a 3BHK in Alpha-1.')

    await page.getByTestId('inquiry-submit-button').click()
    await expect(page.getByTestId('inquiry-success-card')).toBeVisible()
    await expect(page.getByTestId('inquiry-success-card')).toContainText('Naresh Kumar')
    await expect(page.getByTestId('inquiry-success-whatsapp-link')).toHaveAttribute(
      'href',
      /^https:\/\/wa\.me\/917838683434\?text=/,
    )

    // Download .ics calendar invite and verify RFC 5545 CRLF content
    const downloadPromise = page.waitForEvent('download')
    await page.getByTestId('download-ics-button').click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/\.ics$/)

    const filePath = await download.path()
    expect(filePath).not.toBeNull()
    if (filePath) {
      const icsContent = await readFile(filePath, 'utf8')
      expect(icsContent).toContain('BEGIN:VCALENDAR\r\n')
      expect(icsContent).toContain('BEGIN:VEVENT\r\n')
      expect(icsContent).toContain('DTSTART:')
      expect(icsContent).toContain('DTEND:')
      expect(icsContent).toContain('Naresh Kumar')
      expect(icsContent).toContain('END:VCALENDAR\r\n')
    }
  })

  test('passes WCAG AA axe checks on /contact in Light and Dark themes', async ({ page }) => {
    await setupContactStubs(page)

    await page.goto('/contact')
    await expect(page.getByTestId('inquiry-form-card')).toBeVisible()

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
  })
})
