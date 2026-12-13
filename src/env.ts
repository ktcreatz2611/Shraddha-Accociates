/// <reference types="vite/client" />
/**
 * Zod-validated environment variables.
 *
 * Only VITE_* (public) keys belong here.
 * Server-side secrets (SERVICE_ROLE_KEY, CLOUDINARY_API_SECRET, etc.)
 * live exclusively in Supabase Edge Function environment — never here.
 *
 * Strategy:
 *  - Module load is non-fatal so the UI scaffold always renders even before
 *    a Supabase project is wired up (Steps 1–2).
 *  - `env` exports the validated values OR fallback placeholders.
 *  - `assertEnv()` is called by the Supabase client (Step 3+) and throws
 *    at that point if real values are absent.
 */
import { z } from 'zod'

const envSchema = z.object({
  VITE_SUPABASE_URL: z
    .string({ required_error: 'VITE_SUPABASE_URL is required' })
    .url('VITE_SUPABASE_URL must be a valid URL'),
  VITE_SUPABASE_ANON_KEY: z
    .string({ required_error: 'VITE_SUPABASE_ANON_KEY is required' })
    .min(1, 'VITE_SUPABASE_ANON_KEY must not be empty'),
})

export type Env = z.infer<typeof envSchema>

const FALLBACK: Env = {
  VITE_SUPABASE_URL: 'https://placeholder.supabase.co',
  VITE_SUPABASE_ANON_KEY: 'placeholder-anon-key',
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
      `Supabase features will not work until real values are provided in .env.local`,
  )
}

/** Validated env — may contain fallback placeholders if vars are missing. */
export const env = loaded.env

/** Throws if env vars were not valid — call this inside the Supabase client factory (Step 3). */
export function assertEnv(): void {
  if (!loaded.valid) {
    throw new Error(
      `Supabase environment variables are not configured.\n` +
        `Copy .env.example to .env.local and fill in your Supabase project URL and anon key.\n` +
        (loaded.error ?? ''),
    )
  }
}
