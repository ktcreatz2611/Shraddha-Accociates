import { useQuery } from '@tanstack/react-query'
import { AlertCircle, ChevronLeft, ChevronRight, Home, RefreshCw, RotateCcw } from 'lucide-react'
import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { fetchPublicProperties } from '@/features/properties/api'
import {
  parseFiltersFromSearchParams,
  serializeFiltersToSearchParams,
} from '@/features/properties/filters'
import { PropertiesFilterBar } from '@/features/properties/PropertiesFilterBar'
import { PropertyCard } from '@/features/properties/PropertyCard'
import { PropertyMatchAlertDialog } from '@/features/properties/PropertyMatchAlertDialog'
import {
  DEFAULT_PROPERTY_FILTERS,
  DEFAULT_PROPERTY_PAGE_SIZE,
  type PropertyFilters,
} from '@/features/properties/types'

function PropertyCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface">
      <div className="aspect-[16/10] w-full animate-pulse bg-muted" />
      <div className="space-y-3 p-5">
        <div className="flex justify-between gap-2">
          <div className="h-3.5 w-20 animate-pulse rounded bg-muted" />
          <div className="h-3.5 w-24 animate-pulse rounded bg-muted" />
        </div>
        <div className="h-5 w-4/5 animate-pulse rounded bg-muted" />
        <div className="h-5 w-2/5 animate-pulse rounded bg-muted" />
        <div className="flex gap-3 border-t border-border-subtle pt-3">
          <div className="h-3.5 w-20 animate-pulse rounded bg-muted" />
          <div className="h-3.5 w-16 animate-pulse rounded bg-muted" />
        </div>
      </div>
    </div>
  )
}

/**
 * Public `/properties` catalog explorer with URL-synced filters, sorting, and pagination.
 * Intentionally imports zero Three.js modules so `three-vendor` stays off `/properties`.
 */
export function PropertiesExplorerPage() {
  const [searchParams, setSearchParams] = useSearchParams()

  const filters = useMemo(() => parseFiltersFromSearchParams(searchParams), [searchParams])

  const updateFilters = useCallback(
    (patch: Partial<PropertyFilters>) => {
      const next: PropertyFilters = {
        ...filters,
        ...patch,
      }
      // Guardrail: reset page to 1 whenever any filter, search, or sort changes unless page was explicitly changed alone
      const isPaginationOnly =
        Object.keys(patch).length === 1 && Object.prototype.hasOwnProperty.call(patch, 'page')
      if (!isPaginationOnly) {
        next.page = 1
      }
      setSearchParams(serializeFiltersToSearchParams(next), { replace: true })
    },
    [filters, setSearchParams],
  )

  const resetFilters = useCallback(() => {
    setSearchParams(serializeFiltersToSearchParams(DEFAULT_PROPERTY_FILTERS), { replace: true })
  }, [setSearchParams])

  const { data, isPending, isFetching, isError, error, refetch } = useQuery({
    queryKey: ['public-properties', filters],
    queryFn: () => fetchPublicProperties(filters, DEFAULT_PROPERTY_PAGE_SIZE),
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  })

  const items = data?.items ?? []
  const totalCount = data?.totalCount ?? 0
  const totalPages = data?.totalPages ?? 1
  const currentPage = filters.page

  return (
    <main
      data-testid="properties-route"
      className="mx-auto min-h-[75vh] max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12"
    >
      {/* Page Header */}
      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="accent">Greater Noida Portfolio</Badge>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Properties — Shraddha Associates
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-secondary sm:text-base">
            Explore verified residential, commercial, and industrial spaces for sale, purchase, and
            rent across Alpha-1, Beta-1, Gamma sectors, and Ecotech-III.
          </p>
        </div>

        {!isPending && !isError ? (
          <p
            aria-live="polite"
            data-testid="properties-results-count"
            className="text-sm font-semibold text-ink-secondary"
          >
            {totalCount} {totalCount === 1 ? 'listing' : 'listings'} found
            {isFetching ? ' (updating…)' : ''}
          </p>
        ) : null}
      </div>

      {/* URL-Synced Filter Bar */}
      <PropertiesFilterBar
        filters={filters}
        onUpdateFilters={updateFilters}
        onResetFilters={resetFilters}
      />

      {/* Buyer Saved-Search Alerts */}
      <PropertyMatchAlertDialog />

      {/* Results Area */}
      <div className="mt-8">
        {isPending ? (
          <div
            role="status"
            aria-live="polite"
            data-testid="properties-loading"
            className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            <span className="sr-only">Loading published properties…</span>
            {Array.from({ length: 6 }, (_, idx) => (
              <PropertyCardSkeleton key={idx} />
            ))}
          </div>
        ) : isError ? (
          <div
            role="alert"
            data-testid="properties-error"
            className="flex flex-col items-center justify-center rounded-2xl border border-danger/30 bg-surface px-6 py-14 text-center"
          >
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-danger/10 text-danger">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-xl font-semibold text-ink">
              Unable to load listings
            </h2>
            <p className="mt-2 max-w-md text-sm text-ink-secondary">
              {error instanceof Error
                ? error.message
                : 'A network issue interrupted loading published properties. Please retry.'}
            </p>
            <Button
              type="button"
              onClick={() => {
                void refetch()
              }}
              className="mt-5"
              data-testid="properties-retry-button"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div
            data-testid="properties-empty"
            className="flex flex-col items-center justify-center rounded-2xl border border-border-subtle bg-surface px-6 py-14 text-center"
          >
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-tint)] text-accent-text">
              <Home className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-xl font-semibold text-ink">
              No matching properties found
            </h2>
            <p className="mt-2 max-w-md text-sm text-ink-secondary">
              Try widening your budget range, clearing the search term, or resetting active filters
              to see all available Greater Noida listings.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={resetFilters}
              className="mt-5"
              data-testid="empty-reset-filters-button"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reset Filters</span>
            </Button>
          </div>
        ) : (
          <>
            <div
              data-testid="properties-grid"
              className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
            >
              {items.map((property) => (
                <PropertyCard key={property.id} property={property} />
              ))}
            </div>

            {totalPages > 1 ? (
              <nav
                aria-label="Properties pagination"
                className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border-subtle pt-6"
              >
                <p className="text-sm text-ink-secondary">
                  Page <strong className="font-semibold text-ink">{currentPage}</strong> of{' '}
                  <strong className="font-semibold text-ink">{totalPages}</strong>
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={currentPage <= 1}
                    onClick={() => {
                      updateFilters({ page: Math.max(1, currentPage - 1) })
                    }}
                    data-testid="pagination-prev"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Previous</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={currentPage >= totalPages}
                    onClick={() => {
                      updateFilters({ page: Math.min(totalPages, currentPage + 1) })
                    }}
                    data-testid="pagination-next"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </nav>
            ) : null}
          </>
        )}
      </div>
    </main>
  )
}
