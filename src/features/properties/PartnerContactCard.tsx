import {
  CalendarCheck,
  Check,
  Copy,
  FileDown,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { PublicPartnerContact } from '@/features/properties/types'
import { DEFAULT_OFFICE_CONTACTS, OFFICE_ADDRESS } from '@/lib/constants'
import type { PdfBrochureProperty } from '@/lib/pdfBrochure'
import {
  buildPropertyWhatsAppMessage,
  buildTelHref,
  buildWhatsAppUrl,
} from '@/lib/whatsapp'

interface PartnerContactCardProps {
  partner: PublicPartnerContact | null
  propertyTitle: string
  propertySlug: string
  sector: string
  priceLabel: string
  sticky?: boolean
  brochureData?: Omit<PdfBrochureProperty, 'liveUrl' | 'partnerName' | 'partnerPhone'>
}

/**
 * Displays the assigned partner from `public.public_partner_contacts`
 * (or default Shraddha Associates founding office contacts if unassigned),
 * with `tel:`, pre-filled `wa.me`, Copy Share Link, and Schedule a Visit link.
 */
export function PartnerContactCard({
  partner,
  propertyTitle,
  propertySlug,
  sector,
  priceLabel,
  sticky = true,
  brochureData,
}: PartnerContactCardProps) {
  const [copiedState, setCopiedState] = useState<'idle' | 'copied' | 'error'>('idle')
  const [pdfState, setPdfState] = useState<'idle' | 'loading' | 'error'>('idle')
  const [pdfError, setPdfError] = useState<string | null>(null)

  const primaryContact =
    partner && partner.phones.length > 0 ? partner : DEFAULT_OFFICE_CONTACTS[0]
  const isAssignedPartner = Boolean(partner && partner.phones.length > 0)
  const primaryPhone = primaryContact?.phones[0] ?? '7838683434'

  const waMessage = buildPropertyWhatsAppMessage({
    title: propertyTitle,
    sector,
    priceLabel,
    slug: propertySlug,
    partnerName: primaryContact?.full_name ?? 'Shraddha Associates',
  })
  const whatsappUrl = buildWhatsAppUrl(primaryPhone, waMessage)
  const primaryTelHref = buildTelHref(primaryPhone)

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopiedState('copied')
      window.setTimeout(() => {
        setCopiedState('idle')
      }, 3000)
    } catch {
      setCopiedState('error')
      window.setTimeout(() => {
        setCopiedState('idle')
      }, 3000)
    }
  }

  const handleDownloadPdf = async () => {
    if (!brochureData) return
    setPdfState('loading')
    setPdfError(null)
    try {
      const { generatePropertyBrochurePdf } = await import('@/lib/pdfBrochure')
      await generatePropertyBrochurePdf({
        ...brochureData,
        liveUrl: window.location.href,
        partnerName: primaryContact?.full_name ?? 'Shraddha Associates',
        partnerPhone: primaryPhone,
      })
      setPdfState('idle')
    } catch (err: unknown) {
      setPdfState('error')
      setPdfError(
        err instanceof Error ? err.message : 'Unable to generate PDF brochure right now.',
      )
    }
  }

  return (
    <Card
      data-testid="partner-contact-card"
      className={sticky ? 'lg:sticky lg:top-24' : undefined}
    >
      <CardHeader className="border-b border-border-subtle pb-4">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="gold">
            <ShieldCheck className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
            {isAssignedPartner ? 'Assigned Partner' : 'Office Desk'}
          </Badge>
          <span className="text-xs font-medium text-ink-secondary">Direct Advisory</span>
        </div>
        <CardTitle className="mt-2">
          {isAssignedPartner ? primaryContact?.full_name : 'Shraddha Associates Desk'}
        </CardTitle>
        <p className="text-xs text-ink-secondary">
          Speak directly with our Greater Noida team for verified documents and on-site tours.
        </p>
      </CardHeader>

      <CardContent className="space-y-4 pt-5">
        {/* Primary CTA Buttons */}
        <div className="space-y-2.5">
          {whatsappUrl ? (
            <Button
              asChild
              size="lg"
              className="w-full bg-[#115E3F] text-white hover:bg-[#0D4A31] dark:bg-[#2F9E6E] dark:text-[#071A12] dark:hover:bg-[#3FB581]"
            >
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="partner-whatsapp-link"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Chat on WhatsApp</span>
              </a>
            </Button>
          ) : null}

          {primaryTelHref ? (
            <Button asChild variant="outline" size="lg" className="w-full">
              <a href={primaryTelHref} data-testid="partner-call-link">
                <Phone className="h-4 w-4" aria-hidden="true" />
                <span>Call {primaryPhone}</span>
              </a>
            </Button>
          ) : null}

          <Button asChild size="lg" className="w-full">
            <Link to={`/contact?property=${encodeURIComponent(propertySlug)}`}>
              <CalendarCheck className="h-4 w-4" aria-hidden="true" />
              <span>Schedule a Visit</span>
            </Link>
          </Button>

          {brochureData ? (
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full"
              disabled={pdfState === 'loading'}
              onClick={() => {
                void handleDownloadPdf()
              }}
              data-testid="download-pdf-brochure-button"
            >
              {pdfState === 'loading' ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Generating PDF…</span>
                </>
              ) : (
                <>
                  <FileDown className="h-4 w-4" aria-hidden="true" />
                  <span>Download PDF Brochure</span>
                </>
              )}
            </Button>
          ) : null}

          {pdfState === 'error' && pdfError ? (
            <p role="alert" className="text-center text-xs text-danger">
              {pdfError}
            </p>
          ) : null}
        </div>

        {/* All Phones for Assigned Partner or Default Office Directory */}
        {isAssignedPartner && primaryContact && primaryContact.phones.length > 1 ? (
          <div className="rounded-xl border border-border-subtle bg-muted/40 p-3.5 text-sm">
            <p className="text-xs font-semibold tracking-wider text-ink-secondary uppercase">
              Alternate Phone Numbers
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {primaryContact.phones.map((phone) => {
                const telHref = buildTelHref(phone)
                return telHref ? (
                  <a
                    key={phone}
                    href={telHref}
                    className="inline-flex min-h-[44px] items-center rounded-lg border border-border-subtle bg-surface px-3 font-mono text-xs font-semibold text-accent-text hover:border-border-strong"
                  >
                    {phone}
                  </a>
                ) : null
              })}
            </div>
          </div>
        ) : !isAssignedPartner ? (
          <div className="rounded-xl border border-border-subtle bg-muted/40 p-3.5">
            <p className="text-xs font-semibold tracking-wider text-ink-secondary uppercase">
              Founding Partners
            </p>
            <ul className="mt-2 space-y-2 text-xs">
              {DEFAULT_OFFICE_CONTACTS.map((entry) => (
                <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-ink">{entry.full_name}</span>
                  <span className="inline-flex flex-wrap gap-2 font-mono text-accent-text">
                    {entry.phones.map((phone) => {
                      const telHref = buildTelHref(phone)
                      return telHref ? (
                        <a
                          key={phone}
                          href={telHref}
                          className="inline-flex min-h-[44px] items-center underline-offset-4 hover:underline"
                        >
                          {phone}
                        </a>
                      ) : null
                    })}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {/* Copy Share Link */}
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            void handleCopyShareLink()
          }}
          data-testid="copy-share-link-button"
          className="w-full border border-border-subtle"
        >
          {copiedState === 'copied' ? (
            <>
              <Check className="h-4 w-4 text-[#115E3F] dark:text-[#63D6A4]" aria-hidden="true" />
              <span>Link Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy Share Link</span>
            </>
          )}
        </Button>

        <p aria-live="polite" className="sr-only">
          {copiedState === 'copied'
            ? 'Property share link copied to clipboard.'
            : copiedState === 'error'
              ? 'Could not copy link automatically. Copy it from your browser address bar.'
              : ''}
        </p>

        {copiedState === 'error' ? (
          <p className="text-center text-xs text-danger">
            Clipboard unavailable. Please copy the URL from your browser address bar.
          </p>
        ) : null}

        <div className="flex items-start gap-2 border-t border-border-subtle pt-4 text-xs text-ink-secondary">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-text" aria-hidden="true" />
          <address className="not-italic leading-relaxed">{OFFICE_ADDRESS}</address>
        </div>
      </CardContent>
    </Card>
  )
}
