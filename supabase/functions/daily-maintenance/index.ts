import { createClient } from 'npm:@supabase/supabase-js@2'

import { escapeHtml, sendBrevoEmail, sendTelegramAlert } from '../_shared/notify.ts'

const TWO_HOURS_MS = 2 * 60 * 60 * 1000
const SIXTY_DAYS_MS = 60 * 24 * 60 * 60 * 1000

/**
 * Constant-time string comparison to avoid timing side-channels when validating CRON_SECRET.
 */
function timingSafeEqualString(a: string, b: string): boolean {
  const encoder = new TextEncoder()
  const aBytes = encoder.encode(a)
  const bBytes = encoder.encode(b)
  const maxLen = Math.max(aBytes.length, bBytes.length)
  let diff = aBytes.length ^ bBytes.length
  for (let i = 0; i < maxLen; i += 1) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0)
  }
  return diff === 0
}

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405)
  }

  // Guardrail #2: Fail closed with 500 if CRON_SECRET is missing or empty.
  const expectedSecret = (Deno.env.get('CRON_SECRET') ?? '').trim()
  if (!expectedSecret) {
    console.error('daily-maintenance: CRON_SECRET is missing or empty; failing closed')
    return jsonResponse({ error: 'Maintenance secret is not configured.' }, 500)
  }

  const providedSecret = (req.headers.get('x-cron-secret') ?? '').trim()
  if (!providedSecret || !timingSafeEqualString(providedSecret, expectedSecret)) {
    return jsonResponse({ error: 'Unauthorized.' }, 401)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('daily-maintenance: missing Supabase environment variables')
    return jsonResponse({ error: 'Server configuration error.' }, 500)
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })

  const nowIso = new Date().toISOString()
  const slaCutoffIso = new Date(Date.now() - TWO_HOURS_MS).toISOString()
  const staleCutoffIso = new Date(Date.now() - SIXTY_DAYS_MS).toISOString()

  // 1. Escalate uncontacted `new` inquiries older than 2 hours.
  const { data: escalatedRows, error: escalateError } = await serviceClient
    .from('inquiries')
    .update({ sla_escalated_at: nowIso })
    .eq('status', 'new')
    .is('sla_escalated_at', null)
    .lt('created_at', slaCutoffIso)
    .select('id, client_name, client_phone, inquiry_type, created_at')

  if (escalateError) {
    console.error('daily-maintenance: SLA escalation update failed', escalateError.message)
    return jsonResponse({ error: 'Failed to escalate inquiries.' }, 500)
  }

  const escalated = escalatedRows ?? []

  if (escalated.length > 0) {
    const summaryLines = escalated.map(
      (inq) => `- ${inq.client_name} (+91 ${inq.client_phone}, ${inq.inquiry_type})`,
    )
    const telegramText = [
      `SLA Escalation Alert: ${String(escalated.length)} uncontacted lead(s) > 2 hours old`,
      ...summaryLines,
      'Please open /admin/messages immediately.',
    ].join('\n')

    const { data: activePartners } = await serviceClient
      .from('admin_profiles')
      .select('email, full_name')
      .eq('is_active', true)

    const recipients = (activePartners ?? [])
      .filter((p) => typeof p.email === 'string' && p.email.trim().length > 0)
      .map((p) => ({ email: p.email, name: p.full_name }))

    const notifyTasks: Promise<unknown>[] = [sendTelegramAlert(telegramText)]
    if (recipients.length > 0) {
      const htmlItems = escalated
        .map(
          (inq) =>
            `<li><strong>${escapeHtml(inq.client_name)}</strong> (+91 ${escapeHtml(inq.client_phone)}) — ${escapeHtml(inq.inquiry_type)}</li>`,
        )
        .join('')

      notifyTasks.push(
        sendBrevoEmail({
          to: recipients,
          subject: `SLA Alert: ${String(escalated.length)} uncontacted inquiry(ies) — Shraddha Associates`,
          textContent: telegramText,
          htmlContent: [
            `<div style="font-family:Arial,sans-serif;color:#0F1E36;line-height:1.5;">`,
            `<h2 style="margin:0 0 12px;color:#B84F14;">SLA Escalation Alert</h2>`,
            `<p>The following new inquiries have waited more than 2 hours without contact:</p>`,
            `<ul>${htmlItems}</ul>`,
            `<p style="font-size:12px;color:#475569;">Please follow up immediately via the Shraddha Associates Admin Inbox.</p>`,
            `</div>`,
          ].join(''),
        }),
      )
    }
    await Promise.allSettled(notifyTasks)
  }

  // 2. Flag `available` listings untouched for more than 60 days as stale.
  const { data: staleRows, error: staleError } = await serviceClient
    .from('properties')
    .update({ is_stale_flagged: true })
    .eq('status', 'available')
    .eq('is_stale_flagged', false)
    .lt('updated_at', staleCutoffIso)
    .select('id')

  if (staleError) {
    console.error('daily-maintenance: stale listing scan failed', staleError.message)
    return jsonResponse({ error: 'Failed to scan stale listings.' }, 500)
  }

  return jsonResponse(
    {
      escalated_inquiries: escalated.length,
      stale_flagged_properties: (staleRows ?? []).length,
    },
    200,
  )
})
