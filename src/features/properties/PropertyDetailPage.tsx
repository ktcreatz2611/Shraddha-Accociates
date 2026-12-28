import { useQuery } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowLeft,
  Bath,
  BedDouble,
  CheckCircle2,
  Compass,
  Home,
  Layers,
  MapPin,
  Maximize2,
  RefreshCw,
} from 'lucide-react'
import { lazy, Suspense, useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PropertyCalculators } from '@/features/calculators/PropertyCalculators'
import { InquiryForm } from '@/features/inquiries/InquiryForm'
import { fetchPublicPropertyBySlug } from '@/features/properties/api'
import { PartnerContactCard } from '@/features/properties/PartnerContactCard'
import { PropertyGallery } from '@/features/properties/PropertyGallery'
import {
  CATEGORY_LABELS,
  formatInrPrice,
  STATUS_LABELS,
  TRANSACTION_LABELS,
} from '@/lib/propertyFormat'

const LazyProperty3DViewer = lazy(() =>
  import('@/features/property-3d/Property3DViewer').then((m) => ({
    default: m.Property3DViewer,
  })),
)

const LazyPanorama360Viewer = lazy(() =>
  import('@/features/property-3d/Panorama360Viewer').then((m) => ({
    default: m.Panorama360Viewer,
  })),
)

function ViewerSkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="h-[420px] w-full animate-pulse rounded-2xl border border-border-subtle bg-muted/60"
    >
      <span className="sr-only">{label}</span>
    </div>
  )
}

/**
 * Public `/properties/:slug` detail page with gallery lightbox, lazy-loaded 3D floor/unit viewer,
 * conditional 360° panorama viewer, financial calculators, and partner WhatsApp CTA.
 */
export function PropertyDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>()

  const { data: property, isPending, isError, error, refetch } = useQuery({
    queryKey: ['public-property', slug],
    queryFn: () => fetchPublicPropertyBySlug(slug),
    enabled: slug.trim().length > 0,
    staleTime: 60_000,
  })

  // Dynamic document title & meta description per property (restored on unmount)
  useEffect(() => {
    const previousTitle = document.title
    const existingMeta = document.querySelector('meta[name="description"]')
    const previousContent = existingMeta?.getAttribute('content') ?? null
    let createdMeta: HTMLMetaElement | null = null

    if (property) {
      const priceLabel = formatInrPrice(property.price_inr, property.transaction_type)
      document.title = `${property.title} (${priceLabel}) — Shraddha Associates`
      const descriptionText = `${TRANSACTION_LABELS[property.transaction_type]} · ${CATEGORY_LABELS[property.category]} in ${property.sector_location}, Greater Noida. ${property.description.slice(0, 140)}`

      if (existingMeta) {
        existingMeta.setAttribute('content', descriptionText)
      } else {
        createdMeta = document.createElement('meta')
        createdMeta.setAttribute('name', 'description')
        createdMeta.setAttribute('content', descriptionText)
        document.head.appendChild(createdMeta)
      }
    }

    return () => {
      document.title = previousTitle
      if (createdMeta) {
        createdMeta.remove()
      } else if (existingMeta && previousContent !== null) {
        existingMeta.setAttribute('content', previousContent)
      }
    }
  }, [property])

  if (isPending) {
    return (
      <main
        data-testid="property-detail-route"
        className="mx-auto min-h-[75vh] max-w-7xl px-4 py-10 sm:px-6 lg:px-8"
      >
        <div role="status" aria-live="polite" className="space-y-6">
          <span className="sr-only">Loading property details…</span>
          <div className="h-6 w-48 animate-pulse rounded bg-muted" />
          <div className="h-10 w-3/4 animate-pulse rounded bg-muted" />
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="aspect-[16/10] animate-pulse rounded-2xl bg-muted lg:col-span-8" />
            <div className="h-80 animate-pulse rounded-2xl bg-muted lg:col-span-4" />
          </div>
        </div>
      </main>
    )
  }

  if (isError) {
    return (
      <main
        data-testid="property-detail-route"
        className="mx-auto flex min-h-[65vh] max-w-3xl flex-col items-center justify-center px-4 py-16 text-center"
      >
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-danger/10 text-danger">
          <AlertCircle className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-display text-3xl font-bold text-ink">
          Unable to load property
        </h1>
        <p className="mt-2 max-w-md text-sm text-ink-secondary">
          {error instanceof Error ? error.message : 'Please check your connection and try again.'}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button
            type="button"
            onClick={() => {
              void refetch()
            }}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Retry</span>
          </Button>
          <Button asChild variant="outline">
            <Link to="/properties">Back to Properties</Link>
          </Button>
        </div>
      </main>
    )
  }

  if (!property) {
    return (
      <main
        data-testid="property-not-found"
        className="mx-auto flex min-h-[65vh] max-w-3xl flex-col items-center justify-center px-4 py-16 text-center"
      >
        <Badge variant="outline">Listing Unavailable</Badge>
        <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Property Not Found
        </h1>
        <p className="mt-3 max-w-lg text-sm leading-relaxed text-ink-secondary sm:text-base">
          This listing may have been removed, is still in internal review, or the URL may be
          incorrect. Browse all verified Greater Noida properties instead.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link to="/properties">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Browse All Properties</span>
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/">
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>Back to Home</span>
            </Link>
          </Button>
        </div>
      </main>
    )
  }

  const priceLabel = formatInrPrice(property.price_inr, property.transaction_type)
  const pricePerSqft =
    property.area_sqft > 0 && property.transaction_type !== 'rent'
      ? Math.round(property.price_inr / property.area_sqft)
      : null
  const panoramas = property.media.filter((m) => m.media_type === 'panorama_360')

  return (
    <main
      data-testid="property-detail-route"
      className="mx-auto max-w-7xl px-4 py-8 pb-16 sm:px-6 lg:px-8 lg:py-10"
    >
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
        <Link to="/" className="inline-flex min-h-[44px] items-center hover:text-accent-text">
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link to="/properties" className="inline-flex min-h-[44px] items-center hover:text-accent-text">
          Properties
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate font-semibold text-ink">{property.title}</span>
      </nav>

      {/* Header */}
      <header className="mb-8 flex flex-col gap-4 border-b border-border-subtle pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">{STATUS_LABELS[property.status]}</Badge>
            <Badge variant="gold">{TRANSACTION_LABELS[property.transaction_type]}</Badge>
            <Badge variant="outline">{CATEGORY_LABELS[property.category]}</Badge>
          </div>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {property.title}
          </h1>
          <p className="mt-2 flex items-start gap-2 text-sm text-ink-secondary sm:text-base">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-text" aria-hidden="true" />
            <span>{property.address}</span>
          </p>
        </div>

        <div className="shrink-0 lg:text-right">
          <p className="font-display text-3xl font-bold text-ink sm:text-4xl">{priceLabel}</p>
          {pricePerSqft !== null ? (
            <p className="mt-1 text-xs font-medium text-ink-secondary">
              Approx. ₹{new Intl.NumberFormat('en-IN').format(pricePerSqft)} / sq.ft
            </p>
          ) : null}
        </div>
      </header>

      {/* Primary Two-Column Layout */}
      <div className="grid items-start gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-8">
          {/* Gallery & Lightbox */}
          <PropertyGallery media={property.media} propertyTitle={property.title} />

          {/* Key Specifications Strip */}
          <section
            aria-label="Key property specifications"
            className="grid grid-cols-2 gap-3 sm:grid-cols-4"
          >
            <div className="rounded-2xl border border-border-subtle bg-surface p-4">
              <div className="flex items-center gap-1.5 text-xs text-ink-secondary">
                <Maximize2 className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
                <span>Built-Up Area</span>
              </div>
              <p className="mt-1 font-display text-lg font-bold text-ink">
                {new Intl.NumberFormat('en-IN').format(Math.round(property.area_sqft))} sq.ft
              </p>
            </div>

            <div className="rounded-2xl border border-border-subtle bg-surface p-4">
              <div className="flex items-center gap-1.5 text-xs text-ink-secondary">
                <BedDouble className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
                <span>Configuration</span>
              </div>
              <p className="mt-1 font-display text-lg font-bold text-ink">
                {property.bedrooms !== null && property.bedrooms > 0
                  ? `${String(property.bedrooms)} BHK`
                  : CATEGORY_LABELS[property.category]}
              </p>
            </div>

            <div className="rounded-2xl border border-border-subtle bg-surface p-4">
              <div className="flex items-center gap-1.5 text-xs text-ink-secondary">
                <Bath className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
                <span>Bathrooms</span>
              </div>
              <p className="mt-1 font-display text-lg font-bold text-ink">
                {property.bathrooms !== null && property.bathrooms > 0
                  ? String(property.bathrooms)
                  : '—'}
              </p>
            </div>

            <div className="rounded-2xl border border-border-subtle bg-surface p-4">
              <div className="flex items-center gap-1.5 text-xs text-ink-secondary">
                {property.facing ? (
                  <Compass className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
                ) : (
                  <Layers className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
                )}
                <span>{property.facing ? 'Facing' : 'Floor'}</span>
              </div>
              <p className="mt-1 font-display text-lg font-bold text-ink">
                {property.facing ??
                  (property.floor_number !== null
                    ? property.floor_number === 0
                      ? 'Ground'
                      : `Floor ${String(property.floor_number)}`
                    : '—')}
              </p>
            </div>
          </section>

          {/* Description & Amenities */}
          <Card>
            <CardHeader>
              <CardTitle>About This Property</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <p className="text-sm leading-relaxed whitespace-pre-line text-ink-secondary sm:text-base">
                {property.description || 'Contact our Greater Noida office for complete specifications and site-visit details.'}
              </p>

              {property.amenities.length > 0 ? (
                <div>
                  <h3 className="text-xs font-semibold tracking-wider text-ink-secondary uppercase">
                    Highlights &amp; Amenities
                  </h3>
                  <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                    {property.amenities.map((amenity) => (
                      <li
                        key={amenity}
                        className="flex items-center gap-2 rounded-xl border border-border-subtle bg-muted/40 px-3.5 py-2.5 text-sm font-medium text-ink"
                      >
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-accent-text"
                          aria-hidden="true"
                        />
                        <span>{amenity}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Lazy-Loaded Interactive 3D Floor & Unit Viewer */}
          <Suspense fallback={<ViewerSkeleton label="Loading interactive 3D property viewer…" />}>
            <LazyProperty3DViewer
              config={property.three_d_config}
              propertyTitle={property.title}
              floorNumber={property.floor_number}
            />
          </Suspense>

          {/* Conditional Lazy-Loaded 360° Panorama Viewer */}
          {panoramas.length > 0 ? (
            <Suspense fallback={<ViewerSkeleton label="Loading 360° panorama viewer…" />}>
              <LazyPanorama360Viewer panoramas={panoramas} propertyTitle={property.title} />
            </Suspense>
          ) : null}

          {/* Interactive Financial Calculators */}
          <PropertyCalculators
            priceInr={property.price_inr}
            transactionType={property.transaction_type}
          />
        </div>

        {/* Assigned Partner Contact Card & Embedded Inquiry Form */}
        <aside className="space-y-6 lg:col-span-4">
          <PartnerContactCard
            partner={property.partner}
            propertyTitle={property.title}
            propertySlug={property.slug}
            sector={property.sector_location}
            priceLabel={priceLabel}
            sticky={false}
            brochureData={{
              title: property.title,
              slug: property.slug,
              status: property.status,
              category: property.category,
              transactionType: property.transaction_type,
              priceInr: property.price_inr,
              areaSqft: property.area_sqft,
              bedrooms: property.bedrooms,
              bathrooms: property.bathrooms,
              floorNumber: property.floor_number,
              totalFloors: property.total_floors,
              facing: property.facing,
              sectorLocation: property.sector_location,
              address: property.address,
              amenities: property.amenities,
              description: property.description,
              coverUrl:
                property.media.find((m) => m.is_cover)?.secure_url ??
                property.media.find((m) => m.media_type === 'photo')?.secure_url ??
                null,
            }}
          />

          <InquiryForm
            variant="compact"
            defaultType="callback"
            propertyId={property.id}
            propertyTitle={property.title}
            propertySlug={property.slug}
            propertyAddress={property.address}
            heading="Enquire About This Property"
            subheading="Request a callback or book a guided site visit with our partner desk."
          />
        </aside>
      </div>
    </main>
  )
}
