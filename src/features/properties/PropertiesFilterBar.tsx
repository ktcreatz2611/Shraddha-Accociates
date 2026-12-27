import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useId, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { countActiveFilters } from '@/features/properties/filters'
import {
  type PropertyFilters,
  type PropertySortOption,
  SORT_OPTIONS,
} from '@/features/properties/types'
import type { PropertyCategory, TransactionType } from '@/lib/propertyFormat'

interface PropertiesFilterBarProps {
  filters: PropertyFilters
  onUpdateFilters: (patch: Partial<PropertyFilters>) => void
  onResetFilters: () => void
}

/**
 * URL-synced public filter bar for `/properties`. Every filter/search/sort change resets `page` to `1`.
 */
export function PropertiesFilterBar({
  filters,
  onUpdateFilters,
  onResetFilters,
}: PropertiesFilterBarProps) {
  const [searchDraft, setSearchDraft] = useState(filters.q)
  const searchId = useId()
  const transactionId = useId()
  const categoryId = useId()
  const minPriceId = useId()
  const maxPriceId = useId()
  const bedroomsId = useId()
  const sortId = useId()

  const activeCount = countActiveFilters(filters)

  // Keep local search input aligned when URL changes externally (e.g. Back/Forward or Reset)
  useEffect(() => {
    setSearchDraft(filters.q)
  }, [filters.q])

  // Debounce free-text search into URL params (resets page to 1 via parent handler)
  useEffect(() => {
    const trimmedDraft = searchDraft.trim()
    if (trimmedDraft === filters.q) return
    const timer = window.setTimeout(() => {
      onUpdateFilters({ q: trimmedDraft, page: 1 })
    }, 280)
    return () => {
      window.clearTimeout(timer)
    }
  }, [searchDraft, filters.q, onUpdateFilters])

  return (
    <section
      aria-label="Filter properties"
      className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-accent-text" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-ink">Filter Listings</h2>
          {activeCount > 0 ? (
            <Badge variant="accent" data-testid="active-filter-count">
              {activeCount} active
            </Badge>
          ) : null}
        </div>
        {activeCount > 0 || filters.sort !== 'newest' ? (
          <Button
            type="button"
            variant="ghost"
            size="md"
            onClick={() => {
              setSearchDraft('')
              onResetFilters()
            }}
            data-testid="filter-reset-button"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reset Filters</span>
          </Button>
        ) : null}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          onUpdateFilters({ q: searchDraft.trim(), page: 1 })
        }}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12"
      >
        {/* Search */}
        <div className="sm:col-span-2 lg:col-span-4">
          <Label htmlFor={searchId}>Search title, sector, or address</Label>
          <div className="relative mt-1.5">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <Input
              id={searchId}
              data-testid="filter-search-input"
              type="search"
              placeholder="e.g. Alpha-1, 3BHK, MSX Tower-2"
              value={searchDraft}
              onChange={(e) => {
                setSearchDraft(e.target.value)
              }}
              className="pr-10 pl-9"
            />
            {searchDraft ? (
              <button
                type="button"
                aria-label="Clear search query"
                onClick={() => {
                  setSearchDraft('')
                  onUpdateFilters({ q: '', page: 1 })
                }}
                className="absolute top-1/2 right-1 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-ink-secondary hover:bg-muted hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Transaction */}
        <div className="lg:col-span-2">
          <Label htmlFor={transactionId}>Transaction</Label>
          <Select
            id={transactionId}
            data-testid="filter-transaction-select"
            value={filters.transaction}
            onChange={(e) => {
              onUpdateFilters({
                transaction: e.target.value as TransactionType | 'all',
                page: 1,
              })
            }}
            className="mt-1.5"
          >
            <option value="all">All</option>
            <option value="sale">Sale</option>
            <option value="purchase">Purchase</option>
            <option value="rent">Rent</option>
          </Select>
        </div>

        {/* Category */}
        <div className="lg:col-span-2">
          <Label htmlFor={categoryId}>Category</Label>
          <Select
            id={categoryId}
            data-testid="filter-category-select"
            value={filters.category}
            onChange={(e) => {
              onUpdateFilters({
                category: e.target.value as PropertyCategory | 'all',
                page: 1,
              })
            }}
            className="mt-1.5"
          >
            <option value="all">All</option>
            <option value="residential">Residential</option>
            <option value="commercial">Commercial</option>
            <option value="industrial">Industrial</option>
          </Select>
        </div>

        {/* Min Bedrooms */}
        <div className="lg:col-span-2">
          <Label htmlFor={bedroomsId}>Min Bedrooms</Label>
          <Select
            id={bedroomsId}
            data-testid="filter-bedrooms-select"
            value={filters.minBedrooms !== null ? String(filters.minBedrooms) : ''}
            onChange={(e) => {
              const raw = e.target.value
              onUpdateFilters({
                minBedrooms: raw ? Number.parseInt(raw, 10) : null,
                page: 1,
              })
            }}
            className="mt-1.5"
          >
            <option value="">Any</option>
            <option value="1">1+ BHK</option>
            <option value="2">2+ BHK</option>
            <option value="3">3+ BHK</option>
            <option value="4">4+ BHK</option>
          </Select>
        </div>

        {/* Sort */}
        <div className="lg:col-span-2">
          <Label htmlFor={sortId}>Sort by</Label>
          <Select
            id={sortId}
            data-testid="filter-sort-select"
            value={filters.sort}
            onChange={(e) => {
              onUpdateFilters({
                sort: e.target.value as PropertySortOption,
                page: 1,
              })
            }}
            className="mt-1.5"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>

        {/* Min Budget */}
        <div className="lg:col-span-3">
          <Label htmlFor={minPriceId}>Min Budget (INR)</Label>
          <Input
            id={minPriceId}
            data-testid="filter-min-price-input"
            type="number"
            min={0}
            step={100000}
            placeholder="e.g. 5000000"
            value={filters.minPrice ?? ''}
            onChange={(e) => {
              const raw = e.target.value.trim()
              const parsed = raw ? Number.parseInt(raw, 10) : null
              onUpdateFilters({
                minPrice: parsed !== null && Number.isFinite(parsed) && parsed > 0 ? parsed : null,
                page: 1,
              })
            }}
            className="mt-1.5"
          />
        </div>

        {/* Max Budget */}
        <div className="lg:col-span-3">
          <Label htmlFor={maxPriceId}>Max Budget (INR)</Label>
          <Input
            id={maxPriceId}
            data-testid="filter-max-price-input"
            type="number"
            min={0}
            step={100000}
            placeholder="e.g. 20000000"
            value={filters.maxPrice ?? ''}
            onChange={(e) => {
              const raw = e.target.value.trim()
              const parsed = raw ? Number.parseInt(raw, 10) : null
              onUpdateFilters({
                maxPrice: parsed !== null && Number.isFinite(parsed) && parsed > 0 ? parsed : null,
                page: 1,
              })
            }}
            className="mt-1.5"
          />
        </div>
      </form>
    </section>
  )
}
