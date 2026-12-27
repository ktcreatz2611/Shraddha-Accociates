import { z } from 'zod'

export const adminRoleSchema = z.enum(['super_admin', 'partner_admin'])
export type AdminRole = z.infer<typeof adminRoleSchema>

export const ACCOUNT_INACTIVE_MESSAGE =
  'Account inactive or unauthorized. Contact a Super Admin if you believe this is an error.'

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required.')
    .email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
})

export type LoginInput = z.infer<typeof loginSchema>

const phoneEntrySchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9\s-]{10,15}$/, 'Enter a valid 10–15 digit phone number.')

/**
 * Splits a comma-separated phone string into trimmed non-empty entries.
 */
export function parsePhoneList(raw: string): string[] {
  return raw
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
}

export const createAdminSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(100, 'Full name must be 100 characters or fewer.'),
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required.')
    .email('Enter a valid email address.')
    .toLowerCase(),
  phones: z
    .array(phoneEntrySchema)
    .min(1, 'Add at least one phone number.')
    .max(5, 'Maximum 5 phone numbers allowed.'),
  role: adminRoleSchema,
  password: z
    .string()
    .min(10, 'Password must be at least 10 characters.')
    .max(128, 'Password must be 128 characters or fewer.'),
})

export type CreateAdminInput = z.infer<typeof createAdminSchema>

export const updateAdminSchema = z.object({
  id: z.string().uuid('Invalid admin profile ID.'),
  full_name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(100, 'Full name must be 100 characters or fewer.'),
  phones: z
    .array(phoneEntrySchema)
    .min(1, 'Add at least one phone number.')
    .max(5, 'Maximum 5 phone numbers allowed.'),
  role: adminRoleSchema,
})

export type UpdateAdminInput = z.infer<typeof updateAdminSchema>

/**
 * Sanitizes a post-login redirect target so only safe internal `/admin` paths are allowed.
 */
export function sanitizeAdminReturnPath(candidate: unknown): string {
  if (typeof candidate !== 'string') return '/admin'
  const trimmed = candidate.trim()
  if (
    trimmed.startsWith('/admin') &&
    !trimmed.startsWith('//') &&
    !trimmed.startsWith('/admin/login')
  ) {
    return trimmed
  }
  return '/admin'
}
