const DEFAULT_TIMEOUT_MS = 5000

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

/**
 * Escapes untrusted user-supplied text before interpolating into HTML email bodies
 * to prevent HTML injection or phishing markup in partner and buyer emails.
 */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPE_MAP[char] ?? char)
}

export interface NotifyResult {
  sent: boolean
  reason?: string
}

/**
 * Sends a plain-text alert to the configured 3-partner Telegram group via Bot API.
 * Gracefully skips when TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID are unset in local dev,
 * and never throws so upstream lead capture / cron flows remain non-blocking.
 */
export async function sendTelegramAlert(text: string): Promise<NotifyResult> {
  const token = (Deno.env.get('TELEGRAM_BOT_TOKEN') ?? '').trim()
  const chatId = (Deno.env.get('TELEGRAM_CHAT_ID') ?? '').trim()

  if (!token || !chatId) {
    console.info(
      JSON.stringify({
        event: 'notify.telegram.skipped',
        reason: 'missing_credentials',
      }),
    )
    return { sent: false, reason: 'unconfigured' }
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    })

    if (!response.ok) {
      console.error(
        JSON.stringify({
          event: 'notify.telegram.failed',
          status: response.status,
        }),
      )
      return { sent: false, reason: `http_${String(response.status)}` }
    }

    return { sent: true }
  } catch (err: unknown) {
    console.error(
      JSON.stringify({
        event: 'notify.telegram.error',
        message: err instanceof Error ? err.message : String(err),
      }),
    )
    return { sent: false, reason: 'network_error' }
  }
}

export interface BrevoRecipient {
  email: string
  name?: string
}

export interface BrevoEmailInput {
  to: BrevoRecipient[] | string
  subject: string
  htmlContent: string
  textContent: string
}

/**
 * Dispatches an email through Brevo Free v3 SMTP API (`/v3/smtp/email`).
 * Gracefully skips when BREVO_API_KEY / BREVO_SENDER_EMAIL are unset in local dev,
 * and never throws so upstream lead capture / publishing / cron flows remain non-blocking.
 */
export async function sendBrevoEmail(input: BrevoEmailInput): Promise<NotifyResult> {
  const apiKey = (Deno.env.get('BREVO_API_KEY') ?? '').trim()
  const senderEmail = (Deno.env.get('BREVO_SENDER_EMAIL') ?? '').trim()
  const senderName = (Deno.env.get('BREVO_SENDER_NAME') ?? 'Shraddha Associates').trim()

  if (!apiKey || !senderEmail) {
    console.info(
      JSON.stringify({
        event: 'notify.brevo.skipped',
        reason: 'missing_credentials',
      }),
    )
    return { sent: false, reason: 'unconfigured' }
  }

  const recipients: BrevoRecipient[] =
    typeof input.to === 'string' ? [{ email: input.to.trim() }] : input.to.filter((r) => r.email.trim().length > 0)

  if (recipients.length === 0) {
    return { sent: false, reason: 'no_recipients' }
  }

  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: recipients,
        subject: input.subject,
        htmlContent: input.htmlContent,
        textContent: input.textContent,
      }),
      signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    })

    if (!response.ok) {
      console.error(
        JSON.stringify({
          event: 'notify.brevo.failed',
          status: response.status,
        }),
      )
      return { sent: false, reason: `http_${String(response.status)}` }
    }

    return { sent: true }
  } catch (err: unknown) {
    console.error(
      JSON.stringify({
        event: 'notify.brevo.error',
        message: err instanceof Error ? err.message : String(err),
      }),
    )
    return { sent: false, reason: 'network_error' }
  }
}
