import { motion } from 'framer-motion'
import {
  ArrowRight,
  Building,
  Building2,
  CalendarCheck,
  Compass,
  Factory,
  Handshake,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Hero3D } from '@/features/hero-3d/Hero3D'
import { FeaturedPropertiesStrip } from '@/features/properties/FeaturedPropertiesStrip'

const SERVICES = [
  {
    title: 'Residential',
    icon: Building2,
    tag: 'Apartments • Villas • Plots',
    description:
      'Verified 2BHK, 3BHK, and executive apartments, independent kothis, and residential plots across Greater Noida sectors.',
    offerings: ['Sale', 'Purchase', 'Rent'],
  },
  {
    title: 'Commercial',
    icon: Building,
    tag: 'Retail • Offices • Showrooms',
    description:
      'High-visibility retail shops, corporate office suites, and investment-grade commercial towers in Alpha-1 and surrounding hubs.',
    offerings: ['Sale', 'Purchase', 'Rent'],
  },
  {
    title: 'Industrial',
    icon: Factory,
    tag: 'Plots • Warehouses • Sheds',
    description:
      'Strategically located industrial plots, factory sheds, and logistics warehousing with clear documentation and road connectivity.',
    offerings: ['Sale', 'Purchase', 'Rent'],
  },
] as const

const TRUST_PILLARS = [
  {
    icon: ShieldCheck,
    title: 'Verified Greater Noida Inventory',
    detail:
      'Every property mandate undergoes title, allotment, and sector verification before presentation.',
  },
  {
    icon: Handshake,
    title: 'Transparent Deal Structuring',
    detail:
      'Clear pricing, direct documentation walkthroughs, and zero hidden brokerage surprises.',
  },
  {
    icon: Phone,
    title: 'Direct Partner Consultation',
    detail:
      'Work directly with founding partners Naresh Kumar, Sanjay Singh, and Rahul Kumar from visit to registration.',
  },
] as const

const OSM_DIRECTIONS_URL =
  'https://www.openstreetmap.org/search?query=MSX%20Tower%202%2C%20Alpha-1%2C%20Greater%20Noida'
const GOOGLE_MAPS_DIRECTIONS_URL =
  'https://www.google.com/maps/search/?api=1&query=MSX+Tower+2+Alpha+1+Greater+Noida'

/**
 * Public showcase homepage featuring the lazy-loaded 3D tower hero, services trio,
 * trust pillars, and Greater Noida office spotlight (no hardcoded fake listings).
 */
export function HomePage() {
  return (
    <main data-testid="home-route" className="pb-16">
      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pt-10 pb-14 sm:px-6 lg:px-8 lg:pt-14">
        <div className="mx-auto max-w-3xl text-center">
          <Badge variant="accent">Alpha-1, Greater Noida • Sale / Purchase / Rent</Badge>
          <motion.h1
            initial={{ y: 8 }}
            animate={{ y: 0 }}
            transition={{ duration: 0.35 }}
            className="mt-4 font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl lg:text-6xl"
          >
            Modern Homes &amp; Landmark Spaces in Greater Noida
          </motion.h1>
          <p className="mt-4 text-base leading-relaxed text-ink-secondary sm:text-lg">
            Shraddha Associates delivers trusted residential, commercial, and industrial real estate
            advisory across Greater Noida—backed by transparent documentation and direct founding
            partner guidance.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg">
              <Link to="/properties">
                <span>Explore Properties</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link to="/contact">
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                <span>Schedule a Visit</span>
              </Link>
            </Button>
          </div>
        </div>

        <div className="mt-10">
          <Hero3D />
        </div>
      </section>

      {/* Live Featured Properties Strip */}
      <FeaturedPropertiesStrip />

      {/* Services Trio */}
      <section
        aria-labelledby="services-heading"
        className="border-y border-border-subtle bg-muted/40 py-14"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold tracking-wider text-accent-text uppercase">
              Core Advisory
            </span>
            <h2
              id="services-heading"
              className="mt-1 font-display text-3xl font-bold tracking-tight text-ink"
            >
              Residential, Commercial &amp; Industrial Expertise
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-base">
              Dedicated Sale, Purchase, and Rent representation structured around verified titles and
              local sector insight.
            </p>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {SERVICES.map((service) => {
              const Icon = service.icon
              return (
                <Card key={service.title} className="flex flex-col justify-between">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-tint)] text-accent-text">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="text-xs font-semibold text-gold-text">{service.tag}</span>
                    </div>
                    <CardTitle className="mt-3">{service.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col justify-between gap-4">
                    <p className="text-sm leading-relaxed text-ink-secondary">
                      {service.description}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-2">
                      {service.offerings.map((mode) => (
                        <Badge key={mode} variant="outline">
                          {mode}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      </section>

      {/* Trust & Process Strip */}
      <section aria-labelledby="trust-heading" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-navy px-6 py-10 text-alabaster shadow-[var(--shadow-elevated)] sm:px-10">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold tracking-wider text-gold uppercase">
              Why Shraddha Associates
            </span>
            <h2 id="trust-heading" className="mt-1 font-display text-3xl font-bold text-alabaster">
              Built on Clear Paperwork &amp; Direct Accountability
            </h2>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {TRUST_PILLARS.map((pillar) => {
              const Icon = pillar.icon
              return (
                <div
                  key={pillar.title}
                  className="rounded-2xl border border-white/15 bg-white/5 p-5"
                >
                  <Icon className="h-6 w-6 text-[#EE9258]" aria-hidden="true" />
                  <h3 className="mt-3 font-display text-lg font-semibold text-alabaster">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">{pillar.detail}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Office Spotlight */}
      <section aria-labelledby="office-heading" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Card className="overflow-hidden">
          <div className="grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <Badge variant="gold">Visit Our Office</Badge>
              <h2
                id="office-heading"
                className="mt-3 font-display text-3xl font-bold tracking-tight text-ink"
              >
                MSX Tower-2, Alpha-1, Greater Noida
              </h2>
              <div className="mt-3 flex items-start gap-2.5 text-sm leading-relaxed text-ink-secondary sm:text-base">
                <MapPin
                  className="mt-1 h-5 w-5 shrink-0 text-accent-text"
                  aria-hidden="true"
                />
                <address className="not-italic font-medium text-ink">
                  Office No. 216, 2nd Floor, MSX Tower-2, Alpha-1, Greater Noida
                </address>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
                Meet our founding partners in person to review sector layouts, floor plans, and
                verified documentation before scheduling on-site property tours.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Button asChild>
                  <a href={GOOGLE_MAPS_DIRECTIONS_URL} target="_blank" rel="noopener noreferrer">
                    <Compass className="h-4 w-4" aria-hidden="true" />
                    <span>Get Directions (Google Maps)</span>
                  </a>
                </Button>
                <Button asChild variant="outline">
                  <a href={OSM_DIRECTIONS_URL} target="_blank" rel="noopener noreferrer">
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                    <span>View on OpenStreetMap</span>
                  </a>
                </Button>
              </div>
            </div>

            <div className="rounded-2xl border border-border-subtle bg-muted/60 p-6 lg:col-span-5">
              <p className="text-xs font-semibold tracking-wider text-accent-text uppercase">
                Direct Partner Desk
              </p>
              <ul className="mt-3 space-y-1 text-sm">
                <li className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle py-1">
                  <span className="font-semibold text-ink">Naresh Kumar</span>
                  <a
                    href="tel:+917838683434"
                    className="inline-flex min-h-[44px] items-center font-mono font-medium text-accent-text underline-offset-4 hover:underline"
                  >
                    7838683434
                  </a>
                </li>
                <li className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle py-1">
                  <span className="font-semibold text-ink">Sanjay Singh</span>
                  <span className="inline-flex items-center gap-1.5 font-mono font-medium text-accent-text">
                    <a
                      href="tel:+919899009222"
                      className="inline-flex min-h-[44px] items-center underline-offset-4 hover:underline"
                    >
                      9899009222
                    </a>
                    <span aria-hidden="true">/</span>
                    <a
                      href="tel:+919899668626"
                      className="inline-flex min-h-[44px] items-center underline-offset-4 hover:underline"
                    >
                      9899668626
                    </a>
                  </span>
                </li>
                <li className="flex flex-wrap items-center justify-between gap-2 py-1">
                  <span className="font-semibold text-ink">Rahul Kumar</span>
                  <a
                    href="tel:+917903450833"
                    className="inline-flex min-h-[44px] items-center font-mono font-medium text-accent-text underline-offset-4 hover:underline"
                  >
                    7903450833
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </Card>
      </section>
    </main>
  )
}
