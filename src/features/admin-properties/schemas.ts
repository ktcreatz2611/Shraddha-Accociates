import { z } from 'zod'

import { CLOUDINARY_MANAGED_PREFIX } from '@/features/admin-properties/types'
import {
  propertyCategorySchema,
  propertyStatusSchema,
  threeDConfigSchema,
  transactionTypeSchema,
} from '@/lib/propertyFormat'

export {
  formatInrPrice,
  mediaTypeSchema,
  normalizeEnum,
  parseThreeDConfig,
  propertyCategorySchema,
  propertyStatusSchema,
  safePropertyStatus,
  threeDConfigSchema,
  transactionTypeSchema,
  unitLayoutPresetSchema,
} from '@/lib/propertyFormat'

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
