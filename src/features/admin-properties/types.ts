export type TransactionType = 'sale' | 'purchase' | 'rent'
export type PropertyCategory = 'residential' | 'commercial' | 'industrial'
export type PropertyStatus = 'draft' | 'available' | 'reserved' | 'sold' | 'rented'
export type MediaType = 'photo' | 'floor_plan' | 'panorama_360'
export type UnitLayoutPreset = '2bhk' | '3bhk' | '4bhk' | 'commercial_shop' | 'industrial_plot'

export interface ThreeDConfig {
  tower_floors: number
  highlighted_floor: number
  unit_layout_preset: UnitLayoutPreset
}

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

export const UNIT_LAYOUT_PRESET_OPTIONS: readonly {
  value: UnitLayoutPreset
  label: string
}[] = [
  { value: '2bhk', label: '2BHK Floor Plate' },
  { value: '3bhk', label: '3BHK Floor Plate' },
  { value: '4bhk', label: '4BHK Floor Plate' },
  { value: 'commercial_shop', label: 'Commercial Shop / Office' },
  { value: 'industrial_plot', label: 'Industrial Plot / Shed' },
]

export const TRANSACTION_LABELS: Record<TransactionType, string> = {
  sale: 'Sale',
  purchase: 'Purchase',
  rent: 'Rent',
}

export const CATEGORY_LABELS: Record<PropertyCategory, string> = {
  residential: 'Residential',
  commercial: 'Commercial',
  industrial: 'Industrial',
}

export const STATUS_LABELS: Record<PropertyStatus, string> = {
  draft: 'Draft',
  available: 'Available',
  reserved: 'Reserved',
  sold: 'Sold',
  rented: 'Rented',
}

export const MEDIA_TYPE_LABELS: Record<MediaType, string> = {
  photo: 'Photos',
  floor_plan: 'Floor Plans',
  panorama_360: '360° Panoramas',
}
