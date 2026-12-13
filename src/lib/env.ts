/// <reference types="vite/client" />
/**
 * Zod-validated environment variables.
 *
 * Only VITE_* (public) keys belong here.
 * Server-side secrets (SERVICE_ROLE_KEY, CLOUDINARY_API_SECRET, etc.)
 * live exclusively in Supabase Edge Function environment — never here.
 */
import { z } from 'zod'

const envSchema = z.object({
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

const FALLBACK: Env = {
  VITE_SUPABASE_URL: 'https://placeholder.supabase.co',
  VITE_SUPABASE_ANON_KEY: 'placeholder-anon-key',
  VITE_CLOUDINARY_CLOUD_NAME: 'placeholder-cloud',
}

function loadEnv(): { env: Env; valid: boolean; error: string | null } {
  const result = envSchema.safeParse(import.meta.env)
  if (!result.success) {
    const formatted = result.error.issues
      .map((i) => `  • ${i.path.join('.')}: ${i.message}`)
      .join('\n')
    return { env: FALLBACK, valid: false, error: formatted }
  }
  return { env: result.data, valid: true, error: null }
}

const loaded = loadEnv()

if (!loaded.valid) {
  console.warn(
    `[env] Environment variable validation failed:\n${loaded.error ?? ''}\n` +
      `Supabase and Cloudinary features will not work until real values are provided in .env.local`,
  )
}

/** Validated env — may contain fallback placeholders if vars are missing. */
export const env = loaded.env

/** Throws if env vars were not valid — call this inside the Supabase client factory (Step 3). */
export function assertEnv(): void {
  if (!loaded.valid) {
    throw new Error(
      `Supabase and Cloudinary environment variables are not configured.\n` +
        `Copy .env.example to .env.local and fill in your Supabase project URL, anon key, and Cloudinary cloud name.\n` +
        (loaded.error ?? ''),
    )
  }
}
