/// <reference types="vite/client" />
/**
 * Zod-validated environment variables.
 *
 * Only VITE_* (public) keys belong here.
 * Server-side secrets (service role key, media signing secret, email/bot keys, etc.)
 * live exclusively in Supabase Edge Function environment — never here.
 */
import { z } from 'zod'

export const envSchema = z.object({
  VITE_SUPABASE_URL: z
    .string({ required_error: 'VITE_SUPABASE_URL is required' })
    .url('VITE_SUPABASE_URL must be a valid URL'),
  VITE_SUPABASE_ANON_KEY: z
    .string({ required_error: 'VITE_SUPABASE_ANON_KEY is required' })
    .min(1, 'VITE_SUPABASE_ANON_KEY must not be empty'),
  VITE_CLOUDINARY_CLOUD_NAME: z
    .string({ required_error: 'VITE_CLOUDINARY_CLOUD_NAME is required' })
    .min(1, 'VITE_CLOUDINARY_CLOUD_NAME must not be empty'),
})

export type Env = z.infer<typeof envSchema>

/**
 * Validates raw environment values against `envSchema`.
 * Throws a readable error listing every missing or invalid variable name.
 */
export function parseEnv(rawEnv: Record<string, unknown>): Env {
  const result = envSchema.safeParse(rawEnv)
  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => {
        const key = issue.path.join('.') || 'env'
        return `  • ${key}: ${issue.message}`
      })
      .join('\n')
    throw new Error(
      `Invalid or missing environment variables:\n${formatted}\n` +
        `Copy .env.example to .env.local and provide valid VITE_* values.`,
    )
  }
  return result.data
}

/**
 * Returns validated `import.meta.env`, failing fast on missing or invalid keys.
 */
export function getEnv(): Env {
  return parseEnv(import.meta.env)
}
