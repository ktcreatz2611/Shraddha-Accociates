import { z } from 'zod'

import {
  DEFAULT_PROPERTY_FILTERS,
  type PropertyFilters,
  type PropertySortOption,
} from '@/features/properties/types'
import { propertyCategorySchema, transactionTypeSchema } from '@/lib/propertyFormat'

const sortSchema = z.enum(['newest', 'price_asc', 'price_desc', 'area_desc'])

function parsePositiveIntOrNull(raw: string | null, max = 10_000_000_000): number | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const parsed = Number.parseInt(trimmed, 10)
  if (!Number.isFinite(parsed) || parsed <= 0) return null
  return Math.min(max, parsed)
}

/**
 * Safely parses `URLSearchParams` into typed, clamped `PropertyFilters`.
 */
export function parseFiltersFromSearchParams(searchParams: URLSearchParams): PropertyFilters {
  const rawTransaction = searchParams.get('transaction')
  const parsedTransaction = transactionTypeSchema.safeParse(rawTransaction)

  const rawCategory = searchParams.get('category')
  const parsedCategory = propertyCategorySchema.safeParse(rawCategory)

  const rawSort = searchParams.get('sort')
  const parsedSort = sortSchema.safeParse(rawSort)

  const rawPage = parsePositiveIntOrNull(searchParams.get('page'), 1000)

  const q = (searchParams.get('q') ?? '').trim().slice(0, 100)
  const minPrice = parsePositiveIntOrNull(searchParams.get('minPrice'))
  const maxPrice = parsePositiveIntOrNull(searchParams.get('maxPrice'))
  const minBedrooms = parsePositiveIntOrNull(searchParams.get('minBedrooms'), 20)

  return {
    transaction: parsedTransaction.success ? parsedTransaction.data : 'all',
    category: parsedCategory.success ? parsedCategory.data : 'all',
    q,
    minPrice,
    maxPrice,
    minBedrooms,
    sort: parsedSort.success ? (parsedSort.data satisfies PropertySortOption) : 'newest',
    page: rawPage ?? 1,
  }
}

/**
 * Serializes `PropertyFilters` into minimal clean `URLSearchParams` (omitting default values).
 */
export function serializeFiltersToSearchParams(filters: PropertyFilters): URLSearchParams {
  const params = new URLSearchParams()

  if (filters.transaction !== 'all') params.set('transaction', filters.transaction)
  if (filters.category !== 'all') params.set('category', filters.category)
  if (filters.q.trim()) params.set('q', filters.q.trim().slice(0, 100))
  if (filters.minPrice !== null && filters.minPrice > 0) {
    params.set('minPrice', String(Math.round(filters.minPrice)))
  }
  if (filters.maxPrice !== null && filters.maxPrice > 0) {
    params.set('maxPrice', String(Math.round(filters.maxPrice)))
  }
  if (filters.minBedrooms !== null && filters.minBedrooms > 0) {
    params.set('minBedrooms', String(Math.round(filters.minBedrooms)))
  }
  if (filters.sort !== DEFAULT_PROPERTY_FILTERS.sort) params.set('sort', filters.sort)
  if (filters.page > 1) params.set('page', String(filters.page))

  return params
}

/**
 * Counts active user-applied filters (excluding sort and page).
 */
export function countActiveFilters(filters: PropertyFilters): number {
  let count = 0
  if (filters.transaction !== 'all') count += 1
  if (filters.category !== 'all') count += 1
  if (filters.q.trim().length > 0) count += 1
  if (filters.minPrice !== null) count += 1
  if (filters.maxPrice !== null) count += 1
  if (filters.minBedrooms !== null) count += 1
  return count
}

/**
 * Sanitizes a user search string before passing it into PostgREST `.or()` `ilike` predicates.
 * Strips filter grammar characters (`,`, `(`, `)`, `%`, `*`, `\`) to prevent malformed queries.
 */
export function sanitizeSearchTerm(raw: string): string {
  return raw
    .replace(/[,()%*\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
}
