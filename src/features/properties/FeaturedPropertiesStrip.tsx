import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Building2 } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { fetchFeaturedProperties } from '@/features/properties/api'
import { PropertyCard } from '@/features/properties/PropertyCard'

/**
 * Live Homepage Featured Properties strip showing up to 6 available listings.
 * Degrades cleanly to an empty/offline CTA state without logging console errors.
 */
export function FeaturedPropertiesStrip() {
  const { data, isPending, isError } = useQuery({
    queryKey: ['featured-properties'],
    queryFn: () => fetchFeaturedProperties(6),
    staleTime: 60_000,
    retry: false,
  })

  const properties = data ?? []

  return (
    <section
      aria-labelledby="featured-listings-heading"
      data-testid="featured-properties-section"
      className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <span className="text-xs font-semibold tracking-wider text-accent-text uppercase">
            Live Inventory
          </span>
          <h2
            id="featured-listings-heading"
            className="mt-1 font-display text-3xl font-bold tracking-tight text-ink"
          >
            Featured Listings
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-base">
            Currently available residential, commercial, and industrial mandates curated by our
            Alpha-1 Greater Noida partners.
          </p>
        </div>

        <Button asChild variant="outline">
          <Link to="/properties">
            <span>View All Properties</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      {isPending ? (
        <div
          role="status"
          aria-live="polite"
          className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          <span className="sr-only">Loading featured properties…</span>
          {Array.from({ length: 3 }, (_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-2xl border border-border-subtle bg-surface"
            >
              <div className="aspect-[16/10] w-full animate-pulse bg-muted" />
              <div className="space-y-3 p-5">
                <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
                <div className="h-5 w-4/5 animate-pulse rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>
      ) : isError || properties.length === 0 ? (
        <div
          data-testid="featured-properties-empty"
          className="mt-8 flex flex-col items-center justify-center rounded-2xl border border-border-subtle bg-muted/40 px-6 py-10 text-center"
        >
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-tint)] text-accent-text">
            <Building2 className="h-6 w-6" aria-hidden="true" />
          </span>
          <h3 className="mt-4 font-display text-lg font-semibold text-ink">
            Browse Verified Greater Noida Properties
          </h3>
          <p className="mt-1.5 max-w-md text-sm text-ink-secondary">
            Open our live catalog explorer to filter homes, offices, and industrial spaces by
            category, budget, and sector.
          </p>
          <Button asChild className="mt-5">
            <Link to="/properties">
              <span>View All Properties</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      ) : (
        <div
          data-testid="featured-properties-grid"
          className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {properties.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      )}
    </section>
  )
}
