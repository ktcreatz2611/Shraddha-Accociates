import { afterEach, describe, expect, it, vi } from 'vitest'

import { getSupabaseClient, resetSupabaseClientForTests } from './supabase'

describe('getSupabaseClient', () => {
  afterEach(() => {
    resetSupabaseClientForTests()
    vi.unstubAllEnvs()
  })

  it('throws a clear env validation error when VITE_* keys are missing', () => {
    vi.stubEnv('VITE_SUPABASE_URL', '')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '')
    vi.stubEnv('VITE_CLOUDINARY_CLOUD_NAME', '')

    expect(() => getSupabaseClient()).toThrowError(/Invalid or missing environment variables/)
  })

  it('returns a memoized typed Supabase client when env is valid', () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'http://127.0.0.1:54321')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-anon-key')
    vi.stubEnv('VITE_CLOUDINARY_CLOUD_NAME', 'test-cloud')

    const first = getSupabaseClient()
    const second = getSupabaseClient()

    expect(first).toBe(second)
    expect(typeof first.from).toBe('function')
  })
})
