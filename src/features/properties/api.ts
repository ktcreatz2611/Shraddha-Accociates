import { sanitizeSearchTerm } from '@/features/properties/filters'
import {
  DEFAULT_PROPERTY_PAGE_SIZE,
  type PaginatedPropertiesResult,
  type PropertyFilters,
  type PublicPartnerContact,
  type PublicPropertyCard,
  type PublicPropertyDetail,
  type PublicPropertyMedia,
} from '@/features/properties/types'
import {
  mediaTypeSchema,
  normalizeEnum,
  parseThreeDConfig,
  propertyCategorySchema,
  propertyStatusSchema,
  transactionTypeSchema,
} from '@/lib/propertyFormat'
import { getSupabaseClient } from '@/lib/supabase'

interface EmbeddedMediaRow {
  id: string
  media_type: string
  secure_url: string
  caption: string | null
  sort_order: number
  is_cover: boolean
}

interface PropertyListRow {
  id: string
  slug: string
  title: string
  transaction_type: string
  category: string
  status: string
  price_inr: number
  area_sqft: number
  bedrooms: number | null
  bathrooms: number | null
  floor_number: number | null
  total_floors: number | null
  facing: string | null
  sector_location: string
  created_at: string
  property_media?: EmbeddedMediaRow[] | null
}

function pickCoverMedia(mediaRows: readonly EmbeddedMediaRow[] | null | undefined): {
  cover_url: string | null
  cover_caption: string | null
} {
  if (!mediaRows || mediaRows.length === 0) {
    return { cover_url: null, cover_caption: null }
  }
  const sorted = [...mediaRows].sort((a, b) => a.sort_order - b.sort_order)
  const cover =
    sorted.find((m) => m.is_cover) ??
    sorted.find((m) => m.media_type === 'photo') ??
    sorted[0]
  return {
    cover_url: cover?.secure_url ?? null,
    cover_caption: cover?.caption ?? null,
  }
}

function mapRowToCard(row: PropertyListRow): PublicPropertyCard {
  const statusRaw = normalizeEnum(propertyStatusSchema, row.status, 'available')
  const safeStatus: Exclude<PublicPropertyCard['status'], 'draft'> =
    statusRaw === 'draft' ? 'available' : statusRaw
  const { cover_url, cover_caption } = pickCoverMedia(row.property_media)

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    transaction_type: normalizeEnum(transactionTypeSchema, row.transaction_type, 'sale'),
    category: normalizeEnum(propertyCategorySchema, row.category, 'residential'),
    status: safeStatus,
    price_inr: row.price_inr,
    area_sqft: row.area_sqft,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    floor_number: row.floor_number,
    total_floors: row.total_floors,
    facing: row.facing,
    sector_location: row.sector_location,
    cover_url,
    cover_caption,
    created_at: row.created_at,
  }
}

/**
 * Fetches paginated published properties (`status != 'draft'`) using the public `anon` client.
 */
export async function fetchPublicProperties(
  filters: PropertyFilters,
  pageSize: number = DEFAULT_PROPERTY_PAGE_SIZE,
): Promise<PaginatedPropertiesResult> {
  const supabase = getSupabaseClient()
  const safePage = Math.max(1, Math.round(filters.page))
  const safePageSize = Math.min(24, Math.max(1, Math.round(pageSize)))
  const from = (safePage - 1) * safePageSize
  const to = from + safePageSize - 1

  let query = supabase
    .from('properties')
    .select(
      'id, slug, title, transaction_type, category, status, price_inr, area_sqft, bedrooms, bathrooms, floor_number, total_floors, facing, sector_location, created_at, property_media(id, media_type, secure_url, caption, sort_order, is_cover)',
      { count: 'exact' },
    )
    .neq('status', 'draft')

  if (filters.transaction !== 'all') {
    query = query.eq('transaction_type', filters.transaction)
  }
  if (filters.category !== 'all') {
    query = query.eq('category', filters.category)
  }
  if (filters.minPrice !== null) {
    query = query.gte('price_inr', filters.minPrice)
  }
  if (filters.maxPrice !== null) {
    query = query.lte('price_inr', filters.maxPrice)
  }
  if (filters.minBedrooms !== null) {
    query = query.gte('bedrooms', filters.minBedrooms)
  }

  const sanitizedSearch = sanitizeSearchTerm(filters.q)
  if (sanitizedSearch.length > 0) {
    const pattern = `%${sanitizedSearch}%`
    query = query.or(
      `title.ilike.${pattern},sector_location.ilike.${pattern},address.ilike.${pattern}`,
    )
  }

  switch (filters.sort) {
    case 'price_asc':
      query = query.order('price_inr', { ascending: true }).order('created_at', { ascending: false })
      break
    case 'price_desc':
      query = query
        .order('price_inr', { ascending: false })
        .order('created_at', { ascending: false })
      break
    case 'area_desc':
      query = query.order('area_sqft', { ascending: false }).order('created_at', { ascending: false })
      break
    case 'newest':
    default:
      query = query.order('created_at', { ascending: false })
      break
  }

  const { data, count, error } = await query.range(from, to)
  if (error) {
    throw new Error(error.message || 'Unable to load properties right now.')
  }

  const rows = data as PropertyListRow[]
  const totalCount = typeof count === 'number' ? count : rows.length
  const totalPages = Math.max(1, Math.ceil(totalCount / safePageSize))

  return {
    items: rows.map(mapRowToCard),
    totalCount,
    page: safePage,
    pageSize: safePageSize,
    totalPages,
  }
}

/**
 * Fetches up to `limit` available properties for the Homepage Featured Listings strip.
 */
export async function fetchFeaturedProperties(limit = 6): Promise<PublicPropertyCard[]> {
  const supabase = getSupabaseClient()
  const safeLimit = Math.min(12, Math.max(1, Math.round(limit)))

  const { data, error } = await supabase
    .from('properties')
    .select(
      'id, slug, title, transaction_type, category, status, price_inr, area_sqft, bedrooms, bathrooms, floor_number, total_floors, facing, sector_location, created_at, property_media(id, media_type, secure_url, caption, sort_order, is_cover)',
    )
    .eq('status', 'available')
    .order('created_at', { ascending: false })
    .limit(safeLimit)

  if (error) {
    throw new Error(error.message || 'Unable to load featured properties.')
  }

  return (data as PropertyListRow[]).map(mapRowToCard)
}

/**
 * Fetches a single published property by `slug`, its ordered `property_media`,
 * and its assigned partner explicitly from `public.public_partner_contacts`
 * (NEVER queries `admin_profiles` from public pages).
 * Returns `null` when the slug does not exist or belongs to a `draft` listing.
 */
export async function fetchPublicPropertyBySlug(
  slug: string,
): Promise<PublicPropertyDetail | null> {
  const trimmedSlug = slug.trim()
  if (!trimmedSlug) return null

  const supabase = getSupabaseClient()

  const { data: property, error: propertyError } = await supabase
    .from('properties')
    .select(
      'id, slug, title, transaction_type, category, status, price_inr, area_sqft, bedrooms, bathrooms, floor_number, total_floors, facing, sector_location, address, amenities, description, three_d_config, assigned_partner_id, created_at, updated_at',
    )
    .eq('slug', trimmedSlug)
    .neq('status', 'draft')
    .maybeSingle()

  if (propertyError) {
    throw new Error(propertyError.message || 'Unable to load property details.')
  }
  if (!property) {
    return null
  }

  const { data: mediaRows, error: mediaError } = await supabase
    .from('property_media')
    .select('id, media_type, secure_url, caption, sort_order, is_cover')
    .eq('property_id', property.id)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (mediaError) {
    throw new Error(mediaError.message || 'Unable to load property media.')
  }

  let partner: PublicPartnerContact | null = null
  if (property.assigned_partner_id) {
    const { data: partnerRow, error: partnerError } = await supabase
      .from('public_partner_contacts')
      .select('id, full_name, phones, email')
      .eq('id', property.assigned_partner_id)
      .maybeSingle()

    if (!partnerError && partnerRow) {
      partner = {
        id: partnerRow.id,
        full_name: partnerRow.full_name,
        phones: Array.isArray(partnerRow.phones) ? partnerRow.phones : [],
        email: partnerRow.email,
      }
    }
  }

  const category = normalizeEnum(propertyCategorySchema, property.category, 'residential')
  const rawStatus = normalizeEnum(propertyStatusSchema, property.status, 'available')
  if (rawStatus === 'draft') {
    return null
  }

  const media: PublicPropertyMedia[] = mediaRows.map((row) => ({
    id: row.id,
    media_type: normalizeEnum(mediaTypeSchema, row.media_type, 'photo'),
    secure_url: row.secure_url,
    caption: row.caption,
    sort_order: row.sort_order,
    is_cover: row.is_cover,
  }))

  return {
    id: property.id,
    slug: property.slug,
    title: property.title,
    transaction_type: normalizeEnum(transactionTypeSchema, property.transaction_type, 'sale'),
    category,
    status: rawStatus,
    price_inr: property.price_inr,
    area_sqft: property.area_sqft,
    bedrooms: property.bedrooms,
    bathrooms: property.bathrooms,
    floor_number: property.floor_number,
    total_floors: property.total_floors,
    facing: property.facing,
    sector_location: property.sector_location,
    address: property.address,
    amenities: Array.isArray(property.amenities) ? property.amenities : [],
    description: property.description,
    three_d_config: parseThreeDConfig(property.three_d_config, category),
    assigned_partner_id: property.assigned_partner_id,
    media,
    partner,
    created_at: property.created_at,
    updated_at: property.updated_at,
  }
}
