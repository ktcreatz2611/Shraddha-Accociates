import { describe, it, expect } from 'vitest'
import { z } from 'zod'

describe('env schema', () => {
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

  it('validates correct env vars', () => {
    const result = envSchema.safeParse({
      VITE_SUPABASE_URL: 'https://test.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'test-key',
      VITE_CLOUDINARY_CLOUD_NAME: 'test-cloud',
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.VITE_SUPABASE_URL).toBe('https://test.supabase.co')
      expect(result.data.VITE_SUPABASE_ANON_KEY).toBe('test-key')
      expect(result.data.VITE_CLOUDINARY_CLOUD_NAME).toBe('test-cloud')
    }
  })

  it('rejects when VITE_SUPABASE_URL is missing', () => {
    const result = envSchema.safeParse({
      VITE_SUPABASE_ANON_KEY: 'test',
      VITE_CLOUDINARY_CLOUD_NAME: 'test',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['VITE_SUPABASE_URL'])
    }
  })

  it('rejects when VITE_SUPABASE_URL is invalid URL', () => {
    const result = envSchema.safeParse({
      VITE_SUPABASE_URL: 'not-a-url',
      VITE_SUPABASE_ANON_KEY: 'test',
      VITE_CLOUDINARY_CLOUD_NAME: 'test',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.message).toContain('must be a valid URL')
    }
  })

  it('rejects when VITE_SUPABASE_ANON_KEY is empty', () => {
    const result = envSchema.safeParse({
      VITE_SUPABASE_URL: 'https://test.supabase.co',
      VITE_SUPABASE_ANON_KEY: '',
      VITE_CLOUDINARY_CLOUD_NAME: 'test',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['VITE_SUPABASE_ANON_KEY'])
    }
  })

  it('rejects when VITE_CLOUDINARY_CLOUD_NAME is missing', () => {
    const result = envSchema.safeParse({
      VITE_SUPABASE_URL: 'https://test.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'test',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['VITE_CLOUDINARY_CLOUD_NAME'])
    }
  })
})
