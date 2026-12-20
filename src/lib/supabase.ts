import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import { getEnv } from '@/lib/env'
import type { Database } from '@/types/database'

let client: SupabaseClient<Database> | null = null

/**
 * Returns the singleton typed Supabase browser client backed by Zod-validated env config.
 */
export function getSupabaseClient(): SupabaseClient<Database> {
  if (client) return client

  const { VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY } = getEnv()
  client = createClient<Database>(VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  })

  return client
}

/**
 * Resets the cached client instance (intended for unit tests).
 */
export function resetSupabaseClientForTests(): void {
  client = null
}
