import type {
  MediaType,
  PropertyCategory,
  PropertyStatus,
  ThreeDConfig,
  TransactionType,
} from '@/lib/propertyFormat'

export {
  CATEGORY_LABELS,
  MEDIA_TYPE_LABELS,
  type MediaType,
  type PropertyCategory,
  type PropertyStatus,
  STATUS_LABELS,
  type ThreeDConfig,
  TRANSACTION_LABELS,
  type TransactionType,
  UNIT_LAYOUT_PRESET_OPTIONS,
  type UnitLayoutPreset,
} from '@/lib/propertyFormat'

export interface PropertyMediaRecord {
  id: string
  property_id: string
  media_type: MediaType
  cloudinary_public_id: string
  secure_url: string
  caption: string | null
  sort_order: number
  is_cover: boolean
  uploaded_by: string | null
  created_at: string
}

export interface PropertyRecord {
  id: string
  slug: string
  title: string
  transaction_type: TransactionType
  category: PropertyCategory
  status: PropertyStatus
  price_inr: number
  area_sqft: number
  bedrooms: number | null
  bathrooms: number | null
  floor_number: number | null
  total_floors: number | null
  facing: string | null
  sector_location: string
  address: string
  amenities: string[]
  description: string
  three_d_config: ThreeDConfig
  assigned_partner_id: string | null
  is_stale_flagged: boolean
  created_by: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
}

export interface PropertyListItem extends PropertyRecord {
  media_count: number
  cover_url: string | null
  cover_caption: string | null
}

export interface ActivePartnerOption {
  id: string
  full_name: string
  email: string
  phones: string[]
}

export interface SignUploadResponse {
  signature: string
  timestamp: number
  folder: string
  api_key: string
  cloud_name: string
}

export interface DeleteMediaResponse {
  deleted_id: string
  cloudinary_deleted: 'ok' | 'not found' | 'local_bypass'
}

export const CLOUDINARY_MANAGED_PREFIX = 'shraddha-associates/'

export const GREATER_NOIDA_SECTORS = [
  'Alpha-1',
  'Beta-1',
  'Gamma-1',
  'Pari Chowk',
  'Knowledge Park',
  'Ecotech-III',
] as const

export const AMENITY_PRESETS = [
  'Reserved Covered Parking',
  '24x7 Power Backup',
  'Park Facing',
  'Gated Security',
  'Lift Access',
  'Club House',
  'High-Speed Fiber Ready',
  'CCTV Surveillance',
  'Central AC',
  'Visitor Parking',
  'Loading Bay',
  'Three-Phase Industrial Power',
] as const

export const FACING_OPTIONS = [
  'North',
  'North-East',
  'East',
  'South-East',
  'South',
  'South-West',
  'West',
  'North-West',
] as const
