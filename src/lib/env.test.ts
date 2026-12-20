import { afterEach, describe, expect, it, vi } from 'vitest'

import { getEnv, parseEnv } from './env'

describe('parseEnv', () => {
  it('passes with valid environment variables', () => {
    const parsed = parseEnv({
      VITE_SUPABASE_URL: 'https://test.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'test-anon-key',
      VITE_CLOUDINARY_CLOUD_NAME: 'test-cloud',
    })

    expect(parsed).toEqual({
      VITE_SUPABASE_URL: 'https://test.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'test-anon-key',
      VITE_CLOUDINARY_CLOUD_NAME: 'test-cloud',
    })
  })

  it('throws with missing variable names', () => {
    expect(() => parseEnv({})).toThrowError(
      /VITE_SUPABASE_URL[\s\S]*VITE_SUPABASE_ANON_KEY[\s\S]*VITE_CLOUDINARY_CLOUD_NAME/,
    )
  })

  it('throws naming VITE_SUPABASE_URL when it is malformed', () => {
    expect(() =>
      parseEnv({
        VITE_SUPABASE_URL: 'not-a-valid-url',
        VITE_SUPABASE_ANON_KEY: 'test-anon-key',
        VITE_CLOUDINARY_CLOUD_NAME: 'test-cloud',
      }),
    ).toThrowError(/VITE_SUPABASE_URL.*must be a valid URL/)
  })

  it('throws naming VITE_SUPABASE_ANON_KEY when it is empty', () => {
    expect(() =>
      parseEnv({
        VITE_SUPABASE_URL: 'https://test.supabase.co',
        VITE_SUPABASE_ANON_KEY: '',
        VITE_CLOUDINARY_CLOUD_NAME: 'test-cloud',
      }),
    ).toThrowError(/VITE_SUPABASE_ANON_KEY/)
  })

  it('throws naming VITE_CLOUDINARY_CLOUD_NAME when it is missing', () => {
    expect(() =>
      parseEnv({
        VITE_SUPABASE_URL: 'https://test.supabase.co',
        VITE_SUPABASE_ANON_KEY: 'test-anon-key',
      }),
    ).toThrowError(/VITE_CLOUDINARY_CLOUD_NAME/)
  })
})

describe('getEnv', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('validates import.meta.env via parseEnv', () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://stub.supabase.co')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'stub-anon-key')
    vi.stubEnv('VITE_CLOUDINARY_CLOUD_NAME', 'stub-cloud')

    const env = getEnv()
    expect(env.VITE_SUPABASE_URL).toMatch(/^https:\/\//)
    expect(env.VITE_SUPABASE_ANON_KEY.length).toBeGreaterThan(0)
    expect(env.VITE_CLOUDINARY_CLOUD_NAME.length).toBeGreaterThan(0)
  })
})
