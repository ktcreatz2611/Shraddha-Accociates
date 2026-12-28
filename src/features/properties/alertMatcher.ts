import { z } from 'zod'

import { normalizeIndianPhone } from '@/lib/whatsapp'

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === 'string' && value.trim() === '') return undefined
  return value
}

export const propertyAlertFormSchema = z.object({
  client_name: z
    .string()
    .trim()
    .min(2, 'Please enter your full name (at least 2 characters).')
    .max(120, 'Name must be 120 characters or fewer.'),
  client_email: z
    .string()
    .trim()
    .email('Please enter a valid email address.')
    .max(254, 'Email address is too long.')
    .transform((val) => val.toLowerCase()),
  client_phone: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .transform((val, ctx) => {
        const normalized = normalizeIndianPhone(val)
        if (!normalized) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Enter a valid 10-digit Indian mobile number.',
          })
          return z.NEVER
        }
        return normalized
      })
      .optional(),
  ),
  category: z.preprocess(
    emptyToUndefined,
    z.enum(['residential', 'commercial', 'industrial']).optional(),
  ),
  transaction_type: z.preprocess(
    emptyToUndefined,
    z.enum(['sale', 'purchase', 'rent']).optional(),
  ),
  max_price_inr: z.preprocess(
    (val) => {
      if (val === '' || val === null || val === undefined) return undefined
      const num = typeof val === 'number' ? val : Number(val)
      return Number.isFinite(num) ? Math.round(num) : NaN
    },
    z
      .number()
      .int('Budget must be a whole number in INR.')
      .positive('Budget must be greater than zero.')
      .max(1_000_000_000_000, 'Budget exceeds maximum supported limit.')
      .optional(),
  ),
  min_bedrooms: z.preprocess(
    (val) => {
      if (val === '' || val === null || val === undefined) return undefined
      const num = typeof val === 'number' ? val : Number(val)
      return Number.isFinite(num) ? Math.trunc(num) : NaN
    },
    z
      .number()
      .int('Bedrooms must be a whole number.')
      .min(0, 'Bedrooms cannot be negative.')
      .max(20, 'Bedrooms must be 20 or fewer.')
      .optional(),
  ),
  sector_location: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(120, 'Sector must be 120 characters or fewer.').optional(),
  ),
  website_url: z.string().optional(),
})

export type PropertyAlertFormValues = z.infer<typeof propertyAlertFormSchema>

export interface MatchableProperty {
  category: string
  transaction_type: string
  price_inr: number
  bedrooms: number | null
  sector_location: string
}

export interface MatchableAlert {
  is_active: boolean
  category: string | null
  transaction_type: string | null
  max_price_inr: number | null
  min_bedrooms: number | null
  sector_location: string | null
}

/**
 * Pure matcher mirroring `supabase/functions/match-property-alerts/index.ts`.
 */
export function doesPropertyMatchAlert(
  property: MatchableProperty,
  alert: MatchableAlert,
): boolean {
  if (!alert.is_active) return false
  if (alert.category && alert.category !== property.category) return false
  if (alert.transaction_type && alert.transaction_type !== property.transaction_type) return false
  if (alert.max_price_inr !== null && alert.max_price_inr < property.price_inr) return false
  if (alert.min_bedrooms !== null) {
    if (property.bedrooms === null || property.bedrooms < alert.min_bedrooms) return false
  }
  if (alert.sector_location && alert.sector_location.trim().length > 0) {
    const wanted = alert.sector_location.trim().toLowerCase()
    if (!property.sector_location.toLowerCase().includes(wanted)) return false
  }
  return true
}
