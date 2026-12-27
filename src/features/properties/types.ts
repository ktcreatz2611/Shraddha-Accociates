import type {
  MediaType,
  PropertyCategory,
  PropertyStatus,
  ThreeDConfig,
  TransactionType,
} from '@/lib/propertyFormat'

export type PropertySortOption = 'newest' | 'price_asc' | 'price_desc' | 'area_desc'

export interface PublicPropertyMedia {
  id: string
  media_type: MediaType
  secure_url: string
  caption: string | null
  sort_order: number
  is_cover: boolean
}

export interface PublicPartnerContact {
  id: string
  full_name: string
  phones: string[]
  email: string
}

export interface PublicPropertyCard {
  id: string
  slug: string
  title: string
  transaction_type: TransactionType
  category: PropertyCategory
  status: Exclude<PropertyStatus, 'draft'>
  price_inr: number
  area_sqft: number
  bedrooms: number | null
  bathrooms: number | null
  floor_number: number | null
  total_floors: number | null
  facing: string | null
  sector_location: string
  cover_url: string | null
  cover_caption: string | null
  created_at: string
}

export interface PublicPropertyDetail extends Omit<PublicPropertyCard, 'cover_url' | 'cover_caption'> {
  address: string
  amenities: string[]
  description: string
  three_d_config: ThreeDConfig
  assigned_partner_id: string | null
  media: PublicPropertyMedia[]
  partner: PublicPartnerContact | null
  updated_at: string
}

export interface PropertyFilters {
  transaction: TransactionType | 'all'
  category: PropertyCategory | 'all'
  q: string
  minPrice: number | null
  maxPrice: number | null
  minBedrooms: number | null
  sort: PropertySortOption
  page: number
}

export interface PaginatedPropertiesResult {
  items: PublicPropertyCard[]
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
}

export const DEFAULT_PROPERTY_PAGE_SIZE = 9

export const DEFAULT_PROPERTY_FILTERS: PropertyFilters = {
  transaction: 'all',
  category: 'all',
  q: '',
  minPrice: null,
  maxPrice: null,
  minBedrooms: null,
  sort: 'newest',
  page: 1,
}

export const SORT_OPTIONS: readonly { value: PropertySortOption; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'area_desc', label: 'Area: Largest' },
]
