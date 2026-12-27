import { z } from 'zod'

import {
  CLOUDINARY_MANAGED_PREFIX,
  type PropertyCategory,
  type PropertyStatus,
  type ThreeDConfig,
  type TransactionType,
  type UnitLayoutPreset,
} from '@/features/admin-properties/types'

export const transactionTypeSchema = z.enum(['sale', 'purchase', 'rent'])
export const propertyCategorySchema = z.enum(['residential', 'commercial', 'industrial'])
export const propertyStatusSchema = z.enum(['draft', 'available', 'reserved', 'sold', 'rented'])
export const mediaTypeSchema = z.enum(['photo', 'floor_plan', 'panorama_360'])
export const unitLayoutPresetSchema = z.enum([
  '2bhk',
  '3bhk',
  '4bhk',
  'commercial_shop',
  'industrial_plot',
])

export const threeDConfigSchema = z
  .object({
    tower_floors: z
      .number({ invalid_type_error: 'Tower floors must be a number.' })
      .int('Tower floors must be a whole number.')
      .min(1, 'Tower floors must be at least 1.')
      .max(80, 'Tower floors cannot exceed 80.'),
    highlighted_floor: z
      .number({ invalid_type_error: 'Highlighted floor must be a number.' })
      .int('Highlighted floor must be a whole number.')
      .min(0, 'Highlighted floor cannot be negative.')
      .max(80, 'Highlighted floor cannot exceed 80.'),
    unit_layout_preset: unitLayoutPresetSchema,
  })
  .refine((cfg) => cfg.highlighted_floor <= cfg.tower_floors, {
    message: 'Highlighted floor cannot exceed total tower floors.',
    path: ['highlighted_floor'],
  })

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const propertyFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters.')
    .max(140, 'Title cannot exceed 140 characters.'),
  slug: z
    .string()
    .trim()
    .min(3, 'Slug must be at least 3 characters.')
    .max(120, 'Slug cannot exceed 120 characters.')
    .regex(slugPattern, 'Slug must be lowercase kebab-case (letters, numbers, hyphens only).'),
  transaction_type: transactionTypeSchema,
  category: propertyCategorySchema,
  status: propertyStatusSchema,
  price_inr: z
    .number({ invalid_type_error: 'Price is required.' })
    .finite('Price must be a valid number.')
    .int('Price must be a whole rupee amount.')
    .min(0, 'Price cannot be negative.')
    .max(10_000_000_000, 'Price exceeds maximum allowed value.'),
  area_sqft: z
    .number({ invalid_type_error: 'Area is required.' })
    .finite('Area must be a valid number.')
    .positive('Area must be greater than 0 sq.ft.')
    .max(10_000_000, 'Area exceeds maximum allowed value.'),
  bedrooms: z
    .number({ invalid_type_error: 'Bedrooms must be a number.' })
    .int('Bedrooms must be a whole number.')
    .min(0, 'Bedrooms cannot be negative.')
    .max(50, 'Bedrooms cannot exceed 50.')
    .nullable(),
  bathrooms: z
    .number({ invalid_type_error: 'Bathrooms must be a number.' })
    .int('Bathrooms must be a whole number.')
    .min(0, 'Bathrooms cannot be negative.')
    .max(50, 'Bathrooms cannot exceed 50.')
    .nullable(),
  floor_number: z
    .number({ invalid_type_error: 'Floor number must be a number.' })
    .int('Floor number must be a whole number.')
    .min(-5, 'Floor number cannot be below -5.')
    .max(100, 'Floor number cannot exceed 100.')
    .nullable(),
  total_floors: z
    .number({ invalid_type_error: 'Total floors must be a number.' })
    .int('Total floors must be a whole number.')
    .min(0, 'Total floors cannot be negative.')
    .max(100, 'Total floors cannot exceed 100.')
    .nullable(),
  facing: z.string().trim().max(40).nullable(),
  sector_location: z
    .string()
    .trim()
    .min(2, 'Sector / location is required.')
    .max(80, 'Sector / location cannot exceed 80 characters.'),
  address: z
    .string()
    .trim()
    .min(5, 'Full address is required.')
    .max(260, 'Address cannot exceed 260 characters.'),
  amenities: z.array(z.string().trim().min(1).max(60)).max(30),
  description: z.string().trim().max(3000, 'Description cannot exceed 3,000 characters.'),
  three_d_config: threeDConfigSchema,
  assigned_partner_id: z.string().uuid('Invalid partner selection.').nullable(),
})

export type PropertyFormValues = z.infer<typeof propertyFormSchema>

/**
 * Validates Cloudinary's direct upload response before storing in Postgres `property_media`.
 * Ensures `public_id` stays inside `shraddha-associates/<property_id>/` and `secure_url` is on `https://res.cloudinary.com/`.
 */
export function createCloudinaryUploadResponseSchema(propertyId: string) {
  const expectedPrefix = `${CLOUDINARY_MANAGED_PREFIX}${propertyId}/`
  return z.object({
    public_id: z
      .string()
      .min(1, 'Cloudinary upload response is missing public_id.')
      .refine((id) => id.startsWith(expectedPrefix), {
        message: `Uploaded asset public_id must reside under "${expectedPrefix}".`,
      }),
    secure_url: z
      .string()
      .url('Cloudinary upload response returned an invalid secure_url.')
      .refine((url) => url.startsWith('https://res.cloudinary.com/'), {
        message: 'Uploaded asset secure_url must use https://res.cloudinary.com/.',
      }),
  })
}

export const mediaCaptionSchema = z
  .string()
  .trim()
  .max(180, 'Caption cannot exceed 180 characters.')

/**
 * Converts a property title into a clean lowercase kebab-case URL slug.
 */
export function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
    .replace(/-+$/g, '')
}

/**
 * Formats integer INR amounts using Indian numbering shorthand (`₹85 Lakh`, `₹1.45 Cr`, `₹48,000`).
 */
export function formatInrPrice(priceInr: number, transactionType?: TransactionType): string {
  if (!Number.isFinite(priceInr) || priceInr < 0) return '₹0'

  const suffix = transactionType === 'rent' ? '/mo' : ''
  const rounded = Math.round(priceInr)

  if (rounded >= 10_000_000) {
    const crores = rounded / 10_000_000
    const formatted = crores % 1 === 0 ? crores.toFixed(0) : crores.toFixed(2).replace(/0$/, '')
    return `₹${formatted} Cr${suffix}`
  }

  if (rounded >= 100_000) {
    const lakhs = rounded / 100_000
    const formatted = lakhs % 1 === 0 ? lakhs.toFixed(0) : lakhs.toFixed(2).replace(/\.?0+$/, '')
    return `₹${formatted} Lakh${suffix}`
  }

  return `₹${new Intl.NumberFormat('en-IN').format(rounded)}${suffix}`
}

function defaultPresetForCategory(category: PropertyCategory): UnitLayoutPreset {
  if (category === 'commercial') return 'commercial_shop'
  if (category === 'industrial') return 'industrial_plot'
  return '3bhk'
}

/**
 * Parses `three_d_config` JSONB defensively, supporting both the canonical Step 5 shape
 * and legacy Step 3 seed rows (`{ floors, highlightedFloor, unitLayout }`).
 */
export function parseThreeDConfig(
  raw: unknown,
  category: PropertyCategory = 'residential',
): ThreeDConfig {
  const canonical = threeDConfigSchema.safeParse(raw)
  if (canonical.success) {
    return canonical.data
  }

  const fallbackPreset = defaultPresetForCategory(category)
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>
    const rawFloors =
      typeof obj.tower_floors === 'number'
        ? obj.tower_floors
        : typeof obj.floors === 'number'
          ? obj.floors
          : 10
    const towerFloors = Math.min(80, Math.max(1, Math.round(rawFloors)))
    const rawHighlighted =
      typeof obj.highlighted_floor === 'number'
        ? obj.highlighted_floor
        : typeof obj.highlightedFloor === 'number'
          ? obj.highlightedFloor
          : 1
    const highlightedFloor = Math.min(towerFloors, Math.max(0, Math.round(rawHighlighted)))
    const parsedPreset = unitLayoutPresetSchema.safeParse(obj.unit_layout_preset)
    let preset: UnitLayoutPreset = parsedPreset.success ? parsedPreset.data : fallbackPreset

    if (!parsedPreset.success && typeof obj.unitLayout === 'string') {
      const lowered = obj.unitLayout.toLowerCase()
      if (lowered.includes('2bhk')) preset = '2bhk'
      else if (lowered.includes('3bhk')) preset = '3bhk'
      else if (lowered.includes('4bhk')) preset = '4bhk'
      else if (lowered.includes('commercial')) preset = 'commercial_shop'
      else if (lowered.includes('industrial')) preset = 'industrial_plot'
    }

    return {
      tower_floors: towerFloors,
      highlighted_floor: highlightedFloor,
      unit_layout_preset: preset,
    }
  }

  return {
    tower_floors: category === 'industrial' ? 1 : 10,
    highlighted_floor: 1,
    unit_layout_preset: fallbackPreset,
  }
}

export function normalizeEnum<T extends string>(
  schema: z.ZodType<T>,
  value: unknown,
  fallback: T,
): T {
  const parsed = schema.safeParse(value)
  return parsed.success ? parsed.data : fallback
}

export function safePropertyStatus(value: unknown): PropertyStatus {
  return normalizeEnum(propertyStatusSchema, value, 'draft')
}
