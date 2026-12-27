import { useQuery } from '@tanstack/react-query'
import { Building2, Compass, MapPin, MessageCircle, Phone, X } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  fetchPublicPartners,
  fetchPublicPropertyBriefBySlug,
  PUBLIC_PARTNERS_QUERY_KEY,
} from '@/features/inquiries/api'
import { InquiryForm } from '@/features/inquiries/InquiryForm'
import { DEFAULT_OFFICE_CONTACTS, OFFICE_ADDRESS } from '@/lib/constants'
import { buildTelHref, buildWhatsAppUrl } from '@/lib/whatsapp'

const OSM_DIRECTIONS_URL =
  'https://www.openstreetmap.org/search?query=MSX%20Tower%202%2C%20Alpha-1%2C%20Greater%20Noida'
const GOOGLE_MAPS_DIRECTIONS_URL =
  'https://www.google.com/maps/search/?api=1&query=MSX+Tower+2+Alpha+1+Greater+Noida'

/**
 * Full public `/contact` page displaying the verified MSX Tower-2 office card,
 * direct Call & WhatsApp cards for all founding partners, and the full `InquiryForm`
 * (auto-binding `?property=<slug>` when navigated from a property listing).
 */
export function ContactPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const propertySlugParam = searchParams.get('property')?.trim() ?? ''

  const { data: partners = DEFAULT_OFFICE_CONTACTS } = useQuery({
    queryKey: PUBLIC_PARTNERS_QUERY_KEY,
    queryFn: fetchPublicPartners,
    staleTime: 5 * 60_000,
  })

  const { data: boundProperty } = useQuery({
    queryKey: ['contact-property-brief', propertySlugParam],
    queryFn: () => fetchPublicPropertyBriefBySlug(propertySlugParam),
    enabled: propertySlugParam.length > 0,
    staleTime: 60_000,
  })

  const handleClearBoundProperty = () => {
    const next = new URLSearchParams(searchParams)
    next.delete('property')
    setSearchParams(next, { replace: true })
  }

  return (
    <main
      data-testid="contact-route"
      className="mx-auto max-w-7xl px-4 py-10 pb-16 sm:px-6 lg:px-8 lg:py-14"
    >
      {/* Page Header */}
      <header className="max-w-3xl">
        <Badge variant="accent">Alpha-1, Greater Noida • Direct Partner Desk</Badge>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl lg:text-5xl">
          Contact Shraddha Associates
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-secondary sm:text-lg">
          Request a callback, book an on-site visit with instant calendar invite, or connect
          directly with our founding partners for residential, commercial, and industrial property
          advisory.
        </p>
      </header>

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-12">
        {/* Main Inquiry & Site-Visit Form */}
        <section aria-label="Inquiry and site-visit form" className="space-y-4 lg:col-span-7">
          {boundProperty ? (
            <div
              data-testid="contact-bound-property"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-strong bg-muted/50 px-4 py-3 text-sm"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Building2 className="h-4 w-4 shrink-0 text-accent-text" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink-secondary">Enquiring about</p>
                  <Link
                    to={`/properties/${encodeURIComponent(boundProperty.slug)}`}
                    className="truncate font-semibold text-ink underline-offset-4 hover:text-accent-text hover:underline"
                  >
                    {boundProperty.title}
                  </Link>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClearBoundProperty}
                aria-label="Clear selected property"
                className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-lg border border-border-subtle bg-surface text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}

          <InquiryForm
            variant="full"
            defaultType="site_visit"
            {...(boundProperty
              ? {
                  propertyId: boundProperty.id,
                  propertyTitle: boundProperty.title,
                  propertySlug: boundProperty.slug,
                  propertyAddress: boundProperty.address,
                }
              : {})}
          />
        </section>

        {/* Office Card & Founding Partner Contacts */}
        <aside className="space-y-6 lg:col-span-5">
          {/* Verified Office Card */}
          <Card>
            <CardHeader>
              <Badge variant="gold" className="w-fit">
                Head Office
              </Badge>
              <CardTitle className="mt-2">MSX Tower-2, Alpha-1</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start gap-2.5 text-sm leading-relaxed text-ink">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-accent-text" aria-hidden="true" />
                <address className="not-italic font-medium">{OFFICE_ADDRESS}</address>
              </div>
              <p className="text-xs leading-relaxed text-ink-secondary">
                Visit our office near Alpha-1 Metro Station to review sector maps, floor plans, and
                verified paperwork in person before scheduling a site tour.
              </p>
              <div className="flex flex-col gap-2.5 sm:flex-row lg:flex-col xl:flex-row">
                <Button asChild className="flex-1">
                  <a href={GOOGLE_MAPS_DIRECTIONS_URL} target="_blank" rel="noopener noreferrer">
                    <Compass className="h-4 w-4" aria-hidden="true" />
                    <span>Google Maps</span>
                  </a>
                </Button>
                <Button asChild variant="outline" className="flex-1">
                  <a href={OSM_DIRECTIONS_URL} target="_blank" rel="noopener noreferrer">
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                    <span>OpenStreetMap</span>
                  </a>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Founding Partners Direct Directory */}
          <section aria-labelledby="partners-heading" className="space-y-3">
            <h2 id="partners-heading" className="font-display text-xl font-bold text-ink">
              Direct Partner Contacts
            </h2>
            <div className="space-y-3">
              {partners.map((partner) => {
                const primaryPhone = partner.phones[0] ?? ''
                const primaryTel = buildTelHref(primaryPhone)
                const waUrl = buildWhatsAppUrl(
                  primaryPhone,
                  `Hello ${partner.full_name}, I would like to discuss a property requirement in Greater Noida.`,
                )
                return (
                  <Card key={partner.id} data-testid={`contact-partner-card-${partner.id}`}>
                    <CardContent className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-display text-base font-semibold text-ink">
                            {partner.full_name}
                          </h3>
                          <p className="text-xs text-ink-secondary">Founding Partner</p>
                        </div>
                        <div className="flex flex-col items-end gap-1 font-mono text-xs font-semibold text-accent-text">
                          {partner.phones.map((phone) => {
                            const href = buildTelHref(phone)
                            return href ? (
                              <a
                                key={phone}
                                href={href}
                                className="inline-flex min-h-[44px] items-center underline-offset-4 hover:underline"
                              >
                                {phone}
                              </a>
                            ) : null
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {primaryTel ? (
                          <Button asChild variant="outline" size="md" className="w-full">
                            <a href={primaryTel}>
                              <Phone className="h-4 w-4" aria-hidden="true" />
                              <span>Call</span>
                            </a>
                          </Button>
                        ) : null}
                        {waUrl ? (
                          <Button
                            asChild
                            size="md"
                            className="w-full bg-[#115E3F] text-white hover:bg-[#0D4A31] dark:bg-[#2F9E6E] dark:text-[#071A12] dark:hover:bg-[#3FB581]"
                          >
                            <a href={waUrl} target="_blank" rel="noopener noreferrer">
                              <MessageCircle className="h-4 w-4" aria-hidden="true" />
                              <span>WhatsApp</span>
                            </a>
                          </Button>
                        ) : null}
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </section>
        </aside>
      </div>
    </main>
  )
}
