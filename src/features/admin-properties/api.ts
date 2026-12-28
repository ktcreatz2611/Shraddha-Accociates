import { FunctionsHttpError } from '@supabase/supabase-js'

import {
  createCloudinaryUploadResponseSchema,
  mediaTypeSchema,
  normalizeEnum,
  parseThreeDConfig,
  propertyCategorySchema,
  type PropertyFormValues,
  propertyStatusSchema,
  transactionTypeSchema,
} from '@/features/admin-properties/schemas'
import {
  type ActivePartnerOption,
  CLOUDINARY_MANAGED_PREFIX,
  type DeleteMediaResponse,
  type MediaType,
  type PropertyListItem,
  type PropertyMediaRecord,
  type PropertyRecord,
  type PropertyStatus,
  type SignUploadResponse,
} from '@/features/admin-properties/types'
import { getSupabaseClient } from '@/lib/supabase'
import type { Database, Json } from '@/types/database'

export const ADMIN_PROPERTIES_QUERY_KEY = ['admin-properties'] as const
export const ACTIVE_PARTNERS_QUERY_KEY = ['active-partners'] as const

export function propertyDetailQueryKey(propertyId: string) {
  return ['admin-property', propertyId] as const
}

export function propertyMediaQueryKey(propertyId: string) {
  return ['admin-property-media', propertyId] as const
}

type DbPropertyRow = Database['public']['Tables']['properties']['Row']
type DbPropertyMediaRow = Database['public']['Tables']['property_media']['Row']

function mapPropertyRow(row: DbPropertyRow): PropertyRecord {
  const category = normalizeEnum(propertyCategorySchema, row.category, 'residential')
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    transaction_type: normalizeEnum(transactionTypeSchema, row.transaction_type, 'sale'),
    category,
    status: normalizeEnum(propertyStatusSchema, row.status, 'draft'),
    price_inr: row.price_inr,
    area_sqft: row.area_sqft,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    floor_number: row.floor_number,
    total_floors: row.total_floors,
    facing: row.facing,
    sector_location: row.sector_location,
    address: row.address,
    amenities: row.amenities,
    description: row.description,
    three_d_config: parseThreeDConfig(row.three_d_config, category),
    assigned_partner_id: row.assigned_partner_id,
    is_stale_flagged: row.is_stale_flagged,
    created_by: row.created_by,
    updated_by: row.updated_by,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

function mapMediaRow(row: DbPropertyMediaRow): PropertyMediaRecord {
  return {
    id: row.id,
    property_id: row.property_id,
    media_type: normalizeEnum(mediaTypeSchema, row.media_type, 'photo'),
    cloudinary_public_id: row.cloudinary_public_id,
    secure_url: row.secure_url,
    caption: row.caption,
    sort_order: row.sort_order,
    is_cover: row.is_cover,
    uploaded_by: row.uploaded_by,
    created_at: row.created_at,
  }
}

async function extractFunctionErrorMessage(error: unknown): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    const response = error.context as Response | undefined
    if (response) {
      try {
        const body = (await response.json()) as { error?: unknown }
        if (typeof body.error === 'string' && body.error.trim().length > 0) {
          return body.error
        }
      } catch {
        // Response body was not JSON; fall through to default error message.
      }
    }
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message
  }
  return 'Request failed. Please try again.'
}

export async function fetchActivePartners(): Promise<ActivePartnerOption[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('admin_profiles')
    .select('id, full_name, email, phones')
    .eq('is_active', true)
    .order('full_name', { ascending: true })

  if (error) {
    throw new Error(error.message || 'Failed to load active partner list.')
  }
  return data
}

export async function fetchProperties(): Promise<PropertyListItem[]> {
  const supabase = getSupabaseClient()
  const { data: propertiesData, error: propertiesError } = await supabase
    .from('properties')
    .select('*')
    .order('created_at', { ascending: false })

  if (propertiesError) {
    throw new Error(propertiesError.message || 'Failed to load properties.')
  }

  const { data: mediaData, error: mediaError } = await supabase
    .from('property_media')
    .select('id, property_id, secure_url, caption, is_cover, sort_order, media_type')
    .order('is_cover', { ascending: false })
    .order('sort_order', { ascending: true })

  if (mediaError) {
    throw new Error(mediaError.message || 'Failed to load property media summaries.')
  }

  const mediaByProperty = new Map<
    string,
    { count: number; coverUrl: string | null; coverCaption: string | null }
  >()

  for (const item of mediaData) {
    const existing = mediaByProperty.get(item.property_id) ?? {
      count: 0,
      coverUrl: null,
      coverCaption: null,
    }
    existing.count += 1
    if (!existing.coverUrl && (item.is_cover || item.media_type === 'photo')) {
      existing.coverUrl = item.secure_url
      existing.coverCaption = item.caption
    }
    mediaByProperty.set(item.property_id, existing)
  }

  return propertiesData.map((row) => {
    const mapped = mapPropertyRow(row)
    const summary = mediaByProperty.get(row.id)
    return {
      ...mapped,
      media_count: summary?.count ?? 0,
      cover_url: summary?.coverUrl ?? null,
      cover_caption: summary?.coverCaption ?? null,
    }
  })
}

export async function fetchPropertyById(propertyId: string): Promise<PropertyRecord> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('properties')
    .select('*')
    .eq('id', propertyId)
    .single()

  if (error) {
    throw new Error(error.message || 'Property not found.')
  }

  return mapPropertyRow(data)
}

export async function fetchPropertyMedia(propertyId: string): Promise<PropertyMediaRecord[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('property_media')
    .select('*')
    .eq('property_id', propertyId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) {
    throw new Error(error.message || 'Failed to load property media.')
  }

  return data.map(mapMediaRow)
}

function toDbThreeDConfig(values: PropertyFormValues): NonNullable<Json> {
  return {
    tower_floors: values.three_d_config.tower_floors,
    highlighted_floor: values.three_d_config.highlighted_floor,
    unit_layout_preset: values.three_d_config.unit_layout_preset,
  }
}

export async function createProperty(
  values: PropertyFormValues,
  actorProfileId: string | null,
): Promise<PropertyRecord> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('properties')
    .insert({
      title: values.title,
      slug: values.slug,
      transaction_type: values.transaction_type,
      category: values.category,
      status: values.status,
      price_inr: values.price_inr,
      area_sqft: values.area_sqft,
      bedrooms: values.bedrooms,
      bathrooms: values.bathrooms,
      floor_number: values.floor_number,
      total_floors: values.total_floors,
      facing: values.facing,
      sector_location: values.sector_location,
      address: values.address,
      amenities: values.amenities,
      description: values.description,
      three_d_config: toDbThreeDConfig(values),
      assigned_partner_id: values.assigned_partner_id,
      created_by: actorProfileId,
      updated_by: actorProfileId,
    })
    .select('*')
    .single()

  if (error) {
    if (error.code === '23505') {
      throw new Error('A property with this URL slug already exists. Choose a unique slug.')
    }
    throw new Error(error.message || 'Failed to create property.')
  }

  return mapPropertyRow(data)
}

export async function updateProperty(
  propertyId: string,
  values: PropertyFormValues,
  actorProfileId: string | null,
): Promise<PropertyRecord> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('properties')
    .update({
      title: values.title,
      slug: values.slug,
      transaction_type: values.transaction_type,
      category: values.category,
      status: values.status,
      price_inr: values.price_inr,
      area_sqft: values.area_sqft,
      bedrooms: values.bedrooms,
      bathrooms: values.bathrooms,
      floor_number: values.floor_number,
      total_floors: values.total_floors,
      facing: values.facing,
      sector_location: values.sector_location,
      address: values.address,
      amenities: values.amenities,
      description: values.description,
      three_d_config: toDbThreeDConfig(values),
      assigned_partner_id: values.assigned_partner_id,
      is_stale_flagged: false,
      updated_by: actorProfileId,
    })
    .eq('id', propertyId)
    .select('*')
    .single()

  if (error) {
    if (error.code === '23505') {
      throw new Error('A property with this URL slug already exists. Choose a unique slug.')
    }
    throw new Error(error.message || 'Failed to update property.')
  }

  return mapPropertyRow(data)
}

export async function updatePropertyStatus(
  propertyId: string,
  status: PropertyStatus,
  actorProfileId: string | null,
): Promise<PropertyRecord> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('properties')
    .update({
      status,
      is_stale_flagged: false,
      updated_by: actorProfileId,
    })
    .eq('id', propertyId)
    .select('*')
    .single()

  if (error) {
    throw new Error(error.message || 'Failed to update property status.')
  }

  return mapPropertyRow(data)
}

export async function verifyPropertyAvailability(
  propertyId: string,
  actorProfileId: string | null,
): Promise<PropertyRecord> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('properties')
    .update({
      is_stale_flagged: false,
      updated_by: actorProfileId,
    })
    .eq('id', propertyId)
    .select('*')
    .single()

  if (error) {
    throw new Error(error.message || 'Failed to verify property availability.')
  }

  return mapPropertyRow(data)
}

/**
 * Non-blocking call to `match-property-alerts` Edge Function when a listing becomes `available`.
 * Logs and swallows errors so publishing never fails due to notification provider issues.
 */
export async function invokeMatchPropertyAlerts(propertyId: string): Promise<void> {
  try {
    const supabase = getSupabaseClient()
    const result = await supabase.functions.invoke('match-property-alerts', {
      body: { property_id: propertyId },
    })
    const invokeError: unknown = result.error
    if (invokeError) {
      console.warn(
        'match-property-alerts returned an error:',
        await extractFunctionErrorMessage(invokeError),
      )
    }
  } catch (err: unknown) {
    console.warn(
      'match-property-alerts invocation failed:',
      err instanceof Error ? err.message : String(err),
    )
  }
}

export async function invokeSignUpload(
  propertyId: string,
  mediaType: MediaType,
): Promise<SignUploadResponse> {
  const supabase = getSupabaseClient()
  const result = await supabase.functions.invoke<SignUploadResponse>('cloudinary-media', {
    body: {
      action: 'sign_upload',
      property_id: propertyId,
      media_type: mediaType,
    },
  })

  const invokeError: unknown = result.error
  if (invokeError) {
    throw new Error(await extractFunctionErrorMessage(invokeError))
  }

  if (
    !result.data?.signature ||
    !result.data.api_key ||
    !result.data.cloud_name ||
    !result.data.folder
  ) {
    throw new Error('Unexpected signature response from media server.')
  }

  return result.data
}

export async function invokeDeleteMedia(mediaId: string): Promise<DeleteMediaResponse> {
  const supabase = getSupabaseClient()
  const result = await supabase.functions.invoke<DeleteMediaResponse>('cloudinary-media', {
    body: {
      action: 'delete_media',
      media_id: mediaId,
    },
  })

  const invokeError: unknown = result.error
  if (invokeError) {
    throw new Error(await extractFunctionErrorMessage(invokeError))
  }

  if (!result.data?.deleted_id) {
    throw new Error('Unexpected response while deleting media asset.')
  }

  return result.data
}

/**
 * Deletes a property after removing any managed Cloudinary assets (`shraddha-associates/...`)
 * via the `cloudinary-media` Edge Function so no free-tier storage credits leak.
 * Legacy `shraddha-dev/...` seed rows are skipped cleanly and cascade-deleted with the property.
 */
export async function deletePropertyWithMedia(propertyId: string): Promise<void> {
  const supabase = getSupabaseClient()
  const { data: attachedMedia, error: lookupError } = await supabase
    .from('property_media')
    .select('id, cloudinary_public_id')
    .eq('property_id', propertyId)

  if (lookupError) {
    throw new Error(lookupError.message || 'Failed to inspect property media before deletion.')
  }

  for (const media of attachedMedia) {
    if (media.cloudinary_public_id.startsWith(CLOUDINARY_MANAGED_PREFIX)) {
      await invokeDeleteMedia(media.id)
    }
  }

  const { error: deleteError } = await supabase.from('properties').delete().eq('id', propertyId)
  if (deleteError) {
    throw new Error(deleteError.message || 'Failed to delete property.')
  }
}

export async function uploadBlobToCloudinary(
  propertyId: string,
  blob: Blob,
  fileName: string,
  signed: SignUploadResponse,
): Promise<{ public_id: string; secure_url: string }> {
  const formData = new FormData()
  formData.append('file', blob, fileName)
  formData.append('api_key', signed.api_key)
  formData.append('timestamp', String(signed.timestamp))
  formData.append('signature', signed.signature)
  formData.append('folder', signed.folder)

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(signed.cloud_name)}/image/upload`,
    {
      method: 'POST',
      body: formData,
    },
  )

  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok) {
    const errMessage =
      payload &&
      typeof payload === 'object' &&
      'error' in payload &&
      payload.error &&
      typeof payload.error === 'object' &&
      'message' in payload.error &&
      typeof payload.error.message === 'string'
        ? payload.error.message
        : `Cloudinary upload failed (HTTP ${String(response.status)}).`
    throw new Error(errMessage)
  }

  const schema = createCloudinaryUploadResponseSchema(propertyId)
  const parsed = schema.safeParse(payload)
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]
    throw new Error(firstIssue ? firstIssue.message : 'Cloudinary upload response failed validation.')
  }

  return parsed.data
}

export async function insertPropertyMedia(params: {
  propertyId: string
  mediaType: MediaType
  publicId: string
  secureUrl: string
  sortOrder: number
  isCover: boolean
  uploadedBy: string | null
}): Promise<PropertyMediaRecord> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('property_media')
    .insert({
      property_id: params.propertyId,
      media_type: params.mediaType,
      cloudinary_public_id: params.publicId,
      secure_url: params.secureUrl,
      caption: null,
      sort_order: params.sortOrder,
      is_cover: params.isCover,
      uploaded_by: params.uploadedBy,
    })
    .select('*')
    .single()

  if (error) {
    throw new Error(error.message || 'Failed to save media record.')
  }

  return mapMediaRow(data)
}

export async function updateMediaCaption(
  mediaId: string,
  caption: string | null,
): Promise<PropertyMediaRecord> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('property_media')
    .update({ caption })
    .eq('id', mediaId)
    .select('*')
    .single()

  if (error) {
    throw new Error(error.message || 'Failed to update media caption.')
  }

  return mapMediaRow(data)
}

/**
 * Ensures a single cover image per property cleanly.
 */
export async function setPropertyCoverMedia(
  propertyId: string,
  mediaId: string,
): Promise<void> {
  const supabase = getSupabaseClient()
  const { error: clearError } = await supabase
    .from('property_media')
    .update({ is_cover: false })
    .eq('property_id', propertyId)
    .eq('is_cover', true)
    .neq('id', mediaId)

  if (clearError) {
    throw new Error(clearError.message || 'Failed to update previous cover image.')
  }

  const { error: setError } = await supabase
    .from('property_media')
    .update({ is_cover: true })
    .eq('id', mediaId)
    .eq('property_id', propertyId)

  if (setError) {
    throw new Error(setError.message || 'Failed to set cover image.')
  }
}

export async function swapMediaSortOrder(
  first: { id: string; sort_order: number },
  second: { id: string; sort_order: number },
): Promise<void> {
  const supabase = getSupabaseClient()
  const { error: firstError } = await supabase
    .from('property_media')
    .update({ sort_order: second.sort_order })
    .eq('id', first.id)

  if (firstError) {
    throw new Error(firstError.message || 'Failed to reorder media item.')
  }

  const { error: secondError } = await supabase
    .from('property_media')
    .update({ sort_order: first.sort_order })
    .eq('id', second.id)

  if (secondError) {
    throw new Error(secondError.message || 'Failed to reorder media item.')
  }
}
