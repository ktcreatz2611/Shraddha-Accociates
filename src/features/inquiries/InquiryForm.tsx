import {
  AlertCircle,
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Phone,
  PhoneCall,
  Send,
} from 'lucide-react'
import { type SyntheticEvent, useId, useMemo, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { submitInquiry } from '@/features/inquiries/api'
import { inquiryFormSchema } from '@/features/inquiries/schemas'
import type {
  PublicFormInquiryType,
  SubmitInquiryResponse,
} from '@/features/inquiries/types'
import { DEFAULT_OFFICE_CONTACTS, OFFICE_ADDRESS } from '@/lib/constants'
import { downloadSiteVisitIcs } from '@/lib/icsGenerator'
import { buildTelHref, buildWhatsAppUrl } from '@/lib/whatsapp'

const INQUIRY_MODES: readonly {
  value: PublicFormInquiryType
  label: string
  shortLabel: string
  icon: typeof PhoneCall
}[] = [
  { value: 'callback', label: 'Request Callback', shortLabel: 'Callback', icon: PhoneCall },
  { value: 'site_visit', label: 'Schedule Site Visit', shortLabel: 'Site Visit', icon: CalendarCheck },
  { value: 'general', label: 'General Inquiry', shortLabel: 'General', icon: Send },
] as const

interface FieldErrors {
  client_name?: string
  client_phone?: string
  client_email?: string
  preferred_visit_at?: string
  message?: string
}

function getMinDateTimeLocal(): string {
  const minDate = new Date(Date.now() + 10 * 60 * 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${String(minDate.getFullYear())}-${pad(minDate.getMonth() + 1)}-${pad(minDate.getDate())}T${pad(minDate.getHours())}:${pad(minDate.getMinutes())}`
}

function formatVisitDisplay(isoString: string | null): string | null {
  if (!isoString) return null
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(date)
}

export interface InquiryFormProps {
  variant?: 'full' | 'compact'
  defaultType?: PublicFormInquiryType
  propertyId?: string
  propertyTitle?: string
  propertySlug?: string
  propertyAddress?: string
  heading?: string
  subheading?: string
}

/**
 * Reusable accessible public inquiry & site-visit scheduler form.
 * Features Zod inline validation, hidden honeypot spam protection,
 * assigned partner WhatsApp quick link, and instant RFC 5545 `.ics` download for site visits.
 */
export function InquiryForm({
  variant = 'full',
  defaultType = 'site_visit',
  propertyId,
  propertyTitle,
  propertySlug,
  propertyAddress,
  heading,
  subheading,
}: InquiryFormProps) {
  const uid = useId()
  const isCompact = variant === 'compact'

  const [inquiryType, setInquiryType] = useState<PublicFormInquiryType>(defaultType)
  const [clientName, setClientName] = useState('')
  const [clientPhone, setClientPhone] = useState('')
  const [clientEmail, setClientEmail] = useState('')
  const [preferredVisitLocal, setPreferredVisitLocal] = useState('')
  const [message, setMessage] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('') // Honeypot field

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submittedResult, setSubmittedResult] = useState<{
    response: SubmitInquiryResponse
    clientName: string
    notes: string | undefined
  } | null>(null)
  const [icsDownloaded, setIcsDownloaded] = useState(false)

  const minDateTimeLocal = useMemo(() => getMinDateTimeLocal(), [])

  function clearFieldError(key: keyof FieldErrors) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev
      const entries = Object.entries(prev).filter(([k]) => k !== key)
      return Object.fromEntries(entries)
    })
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitError(null)
    setFieldErrors({})

    const isoVisitAt =
      inquiryType === 'site_visit' && preferredVisitLocal.trim().length > 0
        ? new Date(preferredVisitLocal).toISOString()
        : undefined

    const rawCandidate = {
      client_name: clientName,
      client_phone: clientPhone,
      client_email: clientEmail,
      inquiry_type: inquiryType,
      property_id: propertyId,
      preferred_visit_at: isoVisitAt,
      message,
      website_url: websiteUrl,
    }

    const parsed = inquiryFormSchema.safeParse(rawCandidate)
    if (!parsed.success) {
      const nextErrors: FieldErrors = {}
      for (const issue of parsed.error.issues) {
        const pathKey = issue.path[0]
        if (
          pathKey === 'client_name' ||
          pathKey === 'client_phone' ||
          pathKey === 'client_email' ||
          pathKey === 'preferred_visit_at' ||
          pathKey === 'message'
        ) {
          nextErrors[pathKey] ??= issue.message
        }
      }
      setFieldErrors(nextErrors)
      return
    }

    setIsSubmitting(true)
    try {
      const payload = {
        client_name: parsed.data.client_name,
        client_phone: parsed.data.client_phone,
        inquiry_type: parsed.data.inquiry_type,
        ...(parsed.data.client_email ? { client_email: parsed.data.client_email } : {}),
        ...(parsed.data.property_id ? { property_id: parsed.data.property_id } : {}),
        ...(parsed.data.preferred_visit_at
          ? { preferred_visit_at: parsed.data.preferred_visit_at }
          : {}),
        ...(parsed.data.message ? { message: parsed.data.message } : {}),
        ...(parsed.data.website_url ? { website_url: parsed.data.website_url } : {}),
      }

      const response = await submitInquiry(payload)
      setSubmittedResult({
        response,
        clientName: parsed.data.client_name,
        notes: parsed.data.message,
      })
      setIcsDownloaded(false)
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Could not submit your request. Please try again or call our office directly.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleReset() {
    setSubmittedResult(null)
    setSubmitError(null)
    setFieldErrors({})
    setIcsDownloaded(false)
    setClientName('')
    setClientPhone('')
    setClientEmail('')
    setPreferredVisitLocal('')
    setMessage('')
    setWebsiteUrl('')
  }

  if (submittedResult) {
    const { response, clientName: submittedName, notes } = submittedResult
    const partner = response.assigned_partner
    const fallbackDesk = DEFAULT_OFFICE_CONTACTS[0]
    const partnerPhone = partner?.phones[0] ?? fallbackDesk?.phones[0] ?? '7838683434'
    const partnerDisplayName = partner?.full_name ?? 'Shraddha Associates Office Desk'
    const partnerTelHref = buildTelHref(partnerPhone)
    const visitFormatted = formatVisitDisplay(response.preferred_visit_at)

    const waTextLines = [
      `Hello ${partner ? partner.full_name : 'Shraddha Associates'},`,
      `My name is ${submittedName}. I just submitted a ${response.inquiry_type.replace('_', ' ')} request`,
      ...(propertyTitle ? [`for "${propertyTitle}"${propertySlug ? ` (${propertySlug})` : ''}`] : []),
      ...(visitFormatted ? [`preferred for ${visitFormatted}`] : []),
      'on your website. Looking forward to connecting!',
    ]
    const waHref = buildWhatsAppUrl(partnerPhone, waTextLines.join(' '))

    const handleDownloadIcs = () => {
      if (!response.preferred_visit_at) return
      downloadSiteVisitIcs({
        inquiryId: response.inquiry_id,
        startAt: response.preferred_visit_at,
        propertyTitle: propertyTitle ?? null,
        propertyAddress: propertyAddress ?? OFFICE_ADDRESS,
        partnerName: partner?.full_name ?? 'Shraddha Associates Desk',
        partnerPhone,
        clientName: submittedName,
        notes: notes ?? null,
      })
      setIcsDownloaded(true)
    }

    return (
      <Card data-testid="inquiry-success-card" className="border-[#115E3F]/30 dark:border-[#63D6A4]/30">
        <CardHeader className="pb-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#115E3F]/10 text-[#115E3F] dark:bg-[#63D6A4]/15 dark:text-[#63D6A4]">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <CardTitle className="text-xl">
                {response.inquiry_type === 'site_visit'
                  ? 'Site Visit Request Received'
                  : 'Inquiry Received'}
              </CardTitle>
              <p className="mt-1 text-sm text-ink-secondary">
                {partner
                  ? `Thank you, ${submittedName}. Your request has been assigned to ${partner.full_name}.`
                  : `Thank you, ${submittedName}. Our Greater Noida advisory desk will reach out shortly.`}
              </p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="rounded-xl border border-border-subtle bg-muted/50 p-4 text-sm">
            <p className="text-xs font-semibold tracking-wider text-ink-secondary uppercase">
              {partner ? 'Assigned Partner' : 'Office Desk Contact'}
            </p>
            <p className="mt-1 font-display text-base font-semibold text-ink">
              {partnerDisplayName}
            </p>
            {partnerTelHref ? (
              <a
                href={partnerTelHref}
                className="mt-1 inline-flex min-h-[44px] items-center gap-2 font-mono text-sm font-semibold text-accent-text underline-offset-4 hover:underline"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                <span>{partnerPhone}</span>
              </a>
            ) : null}
            {visitFormatted ? (
              <p className="mt-2 border-t border-border-subtle pt-2 text-xs text-ink-secondary">
                Preferred Slot: <strong className="text-ink">{visitFormatted}</strong>
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2.5">
            {response.inquiry_type === 'site_visit' && response.preferred_visit_at ? (
              <Button
                type="button"
                size="lg"
                onClick={handleDownloadIcs}
                data-testid="download-ics-button"
                className="w-full"
              >
                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                <span>{icsDownloaded ? 'Calendar Invite Downloaded (.ics)' : 'Add to Calendar (.ics)'}</span>
              </Button>
            ) : null}

            {waHref ? (
              <Button
                asChild
                size="lg"
                className="w-full bg-[#115E3F] text-white hover:bg-[#0D4A31] dark:bg-[#2F9E6E] dark:text-[#071A12] dark:hover:bg-[#3FB581]"
              >
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="inquiry-success-whatsapp-link"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Chat on WhatsApp</span>
                </a>
              </Button>
            ) : null}

            <Button type="button" variant="outline" onClick={handleReset} className="w-full">
              Submit Another Inquiry
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card data-testid="inquiry-form-card">
      <CardHeader className={isCompact ? 'pb-3' : undefined}>
        <CardTitle className={isCompact ? 'text-xl' : 'text-2xl'}>
          {heading ?? (isCompact ? 'Request Callback or Site Visit' : 'Send an Inquiry')}
        </CardTitle>
        <p className="mt-1 text-sm text-ink-secondary">
          {subheading ??
            (propertyTitle
              ? `Direct partner response for ${propertyTitle}.`
              : 'Get matched directly with a founding partner at MSX Tower-2, Alpha-1.')}
        </p>
      </CardHeader>

      <CardContent>
        <form
          onSubmit={(e) => {
            void handleSubmit(e)
          }}
          noValidate
          className="space-y-4"
        >
          {/* Mode Switcher */}
          <fieldset>
            <legend className="mb-2 text-xs font-semibold tracking-wider text-ink-secondary uppercase">
              Inquiry Type
            </legend>
            <div className={isCompact ? 'grid grid-cols-3 gap-1.5' : 'grid grid-cols-1 gap-2 sm:grid-cols-3'}>
              {INQUIRY_MODES.map((mode) => {
                const Icon = mode.icon
                const active = inquiryType === mode.value
                return (
                  <button
                    key={mode.value}
                    type="button"
                    aria-pressed={active}
                    data-testid={`inquiry-type-${mode.value}`}
                    onClick={() => {
                      setInquiryType(mode.value)
                      if (mode.value !== 'site_visit') {
                        clearFieldError('preferred_visit_at')
                      }
                    }}
                    className={[
                      'inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]',
                      active
                        ? 'border-transparent bg-navy text-alabaster dark:bg-[#EE9258] dark:text-[#0F1E36]'
                        : 'border-border-strong bg-surface text-ink hover:bg-muted',
                    ].join(' ')}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{isCompact ? mode.shortLabel : mode.label}</span>
                  </button>
                )
              })}
            </div>
          </fieldset>

          {/* Hidden Honeypot Field (spam protection) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-[9999px] h-px w-px overflow-hidden opacity-0"
          >
            <label htmlFor={`${uid}-website`}>Website URL</label>
            <input
              id={`${uid}-website`}
              name="website_url"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={websiteUrl}
              onChange={(e) => {
                setWebsiteUrl(e.target.value)
              }}
            />
          </div>

          <div className={isCompact ? 'space-y-4' : 'grid gap-4 sm:grid-cols-2'}>
            <div className="space-y-1.5">
              <Label htmlFor={`${uid}-name`}>
                Full Name <span className="text-danger">*</span>
              </Label>
              <Input
                id={`${uid}-name`}
                name="client_name"
                type="text"
                autoComplete="name"
                placeholder="e.g., Ananya Sharma"
                value={clientName}
                onChange={(e) => {
                  setClientName(e.target.value)
                  clearFieldError('client_name')
                }}
                hasError={Boolean(fieldErrors.client_name)}
                aria-invalid={Boolean(fieldErrors.client_name)}
                aria-describedby={fieldErrors.client_name ? `${uid}-name-error` : undefined}
                data-testid="inquiry-name-input"
              />
              {fieldErrors.client_name ? (
                <p id={`${uid}-name-error`} role="alert" className="text-xs font-medium text-danger">
                  {fieldErrors.client_name}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`${uid}-phone`}>
                Indian Mobile Number <span className="text-danger">*</span>
              </Label>
              <Input
                id={`${uid}-phone`}
                name="client_phone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                placeholder="e.g., 9876543210"
                value={clientPhone}
                onChange={(e) => {
                  setClientPhone(e.target.value)
                  clearFieldError('client_phone')
                }}
                hasError={Boolean(fieldErrors.client_phone)}
                aria-invalid={Boolean(fieldErrors.client_phone)}
                aria-describedby={fieldErrors.client_phone ? `${uid}-phone-error` : undefined}
                data-testid="inquiry-phone-input"
              />
              {fieldErrors.client_phone ? (
                <p id={`${uid}-phone-error`} role="alert" className="text-xs font-medium text-danger">
                  {fieldErrors.client_phone}
                </p>
              ) : null}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-email`}>Email Address (optional)</Label>
            <Input
              id={`${uid}-email`}
              name="client_email"
              type="email"
              autoComplete="email"
              placeholder="e.g., ananya@example.com"
              value={clientEmail}
              onChange={(e) => {
                setClientEmail(e.target.value)
                clearFieldError('client_email')
              }}
              hasError={Boolean(fieldErrors.client_email)}
              aria-invalid={Boolean(fieldErrors.client_email)}
              aria-describedby={fieldErrors.client_email ? `${uid}-email-error` : undefined}
              data-testid="inquiry-email-input"
            />
            {fieldErrors.client_email ? (
              <p id={`${uid}-email-error`} role="alert" className="text-xs font-medium text-danger">
                {fieldErrors.client_email}
              </p>
            ) : null}
          </div>

          {inquiryType === 'site_visit' ? (
            <div className="space-y-1.5">
              <Label htmlFor={`${uid}-visit-at`}>
                Preferred Visit Date &amp; Time <span className="text-danger">*</span>
              </Label>
              <Input
                id={`${uid}-visit-at`}
                name="preferred_visit_at"
                type="datetime-local"
                min={minDateTimeLocal}
                value={preferredVisitLocal}
                onChange={(e) => {
                  setPreferredVisitLocal(e.target.value)
                  clearFieldError('preferred_visit_at')
                }}
                hasError={Boolean(fieldErrors.preferred_visit_at)}
                aria-invalid={Boolean(fieldErrors.preferred_visit_at)}
                aria-describedby={
                  fieldErrors.preferred_visit_at ? `${uid}-visit-error` : `${uid}-visit-hint`
                }
                data-testid="inquiry-visit-input"
              />
              <p id={`${uid}-visit-hint`} className="text-xs text-ink-secondary">
                After submitting, you can download a 1-hour calendar invite (.ics) instantly.
              </p>
              {fieldErrors.preferred_visit_at ? (
                <p id={`${uid}-visit-error`} role="alert" className="text-xs font-medium text-danger">
                  {fieldErrors.preferred_visit_at}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-message`}>Message (optional)</Label>
            <Textarea
              id={`${uid}-message`}
              name="message"
              rows={isCompact ? 3 : 4}
              maxLength={1500}
              placeholder="Share preferred sector, budget range, floor preference, or questions…"
              value={message}
              onChange={(e) => {
                setMessage(e.target.value)
                clearFieldError('message')
              }}
              hasError={Boolean(fieldErrors.message)}
              aria-invalid={Boolean(fieldErrors.message)}
              aria-describedby={fieldErrors.message ? `${uid}-message-error` : undefined}
              data-testid="inquiry-message-input"
            />
            {fieldErrors.message ? (
              <p id={`${uid}-message-error`} role="alert" className="text-xs font-medium text-danger">
                {fieldErrors.message}
              </p>
            ) : null}
          </div>

          {submitError ? (
            <div
              role="alert"
              data-testid="inquiry-submit-error"
              className="flex items-start gap-2 rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm text-danger"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          ) : null}

          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting}
            data-testid="inquiry-submit-button"
            className="w-full"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Submitting…</span>
              </>
            ) : inquiryType === 'site_visit' ? (
              <>
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                <span>Confirm Site Visit Request</span>
              </>
            ) : inquiryType === 'callback' ? (
              <>
                <PhoneCall className="h-4 w-4" aria-hidden="true" />
                <span>Request Callback</span>
              </>
            ) : (
              <>
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Send Inquiry</span>
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
