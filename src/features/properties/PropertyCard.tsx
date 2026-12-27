import { Bath, BedDouble, Layers, MapPin, Maximize2 } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/badge'
import { PropertyCoverImage } from '@/features/properties/PropertyCoverImage'
import type { PublicPropertyCard } from '@/features/properties/types'
import { cn } from '@/lib/cn'
import {
  CATEGORY_LABELS,
  formatInrPrice,
  STATUS_LABELS,
  TRANSACTION_LABELS,
} from '@/lib/propertyFormat'

function statusBadgeClasses(status: PublicPropertyCard['status']): string {
  switch (status) {
    case 'available':
      return 'border-transparent bg-[#115E3F] text-white dark:bg-[#2F9E6E] dark:text-[#071A12]'
    case 'reserved':
      return 'border-transparent bg-[#9A5B06] text-white dark:bg-[#E7B15A] dark:text-[#1D1202]'
    case 'sold':
      return 'border-transparent bg-[#8B1E2E] text-white dark:bg-[#E57384] dark:text-[#1F070B]'
    case 'rented':
      return 'border-transparent bg-[#1E293B] text-white dark:bg-[#CBD5E1] dark:text-[#0F172A]'
  }
}

interface PropertyCardProps {
  property: PublicPropertyCard
}

/**
 * Responsive public property card with lazy Cloudinary cover, status pill, INR price,
 * key architectural specs, and smooth hover transition.
 */
export function PropertyCard({ property }: PropertyCardProps) {
  const priceLabel = formatInrPrice(property.price_inr, property.transaction_type)
  const areaLabel = `${new Intl.NumberFormat('en-IN').format(Math.round(property.area_sqft))} sq.ft`
  const floorLabel =
    property.floor_number !== null
      ? property.floor_number === 0
        ? 'Ground Floor'
        : `Floor ${String(property.floor_number)}${property.total_floors ? `/${String(property.total_floors)}` : ''}`
      : null

  return (
    <Link
      to={`/properties/${property.slug}`}
      data-testid={`property-card-${property.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-[var(--shadow-card)] transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-[var(--shadow-elevated)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
    >
      <div className="relative">
        <PropertyCoverImage
          src={property.cover_url}
          alt={property.cover_caption ?? `${property.title} in ${property.sector_location}`}
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <Badge className={cn('shadow-xs', statusBadgeClasses(property.status))}>
            {STATUS_LABELS[property.status]}
          </Badge>
          <Badge variant="outline" className="border-white/30 bg-navy/85 text-alabaster">
            {TRANSACTION_LABELS[property.transaction_type]}
          </Badge>
        </div>
        <div className="absolute right-3 bottom-3">
          <span className="rounded-lg bg-navy/90 px-3 py-1.5 font-display text-base font-bold text-alabaster shadow-sm backdrop-blur-xs">
            {priceLabel}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-accent-text uppercase">
            <span>{CATEGORY_LABELS[property.category]}</span>
            <span className="inline-flex items-center gap-1 text-ink-secondary normal-case">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-accent-text" aria-hidden="true" />
              <span className="truncate">{property.sector_location}</span>
            </span>
          </div>

          <h3 className="mt-2 line-clamp-2 font-display text-lg font-semibold leading-snug text-ink transition-colors group-hover:text-accent-text">
            {property.title}
          </h3>
        </div>

        <dl className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border-subtle pt-3.5 text-xs font-medium text-ink-secondary">
          <div className="inline-flex items-center gap-1.5">
            <dt className="sr-only">Area</dt>
            <Maximize2 className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
            <dd>{areaLabel}</dd>
          </div>
          {property.bedrooms !== null && property.bedrooms > 0 ? (
            <div className="inline-flex items-center gap-1.5">
              <dt className="sr-only">Bedrooms</dt>
              <BedDouble className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
              <dd>{property.bedrooms} BHK</dd>
            </div>
          ) : null}
          {property.bathrooms !== null && property.bathrooms > 0 ? (
            <div className="inline-flex items-center gap-1.5">
              <dt className="sr-only">Bathrooms</dt>
              <Bath className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
              <dd>{property.bathrooms} Bath</dd>
            </div>
          ) : null}
          {floorLabel ? (
            <div className="inline-flex items-center gap-1.5">
              <dt className="sr-only">Floor</dt>
              <Layers className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
              <dd>{floorLabel}</dd>
            </div>
          ) : null}
        </dl>
      </div>
    </Link>
  )
}
