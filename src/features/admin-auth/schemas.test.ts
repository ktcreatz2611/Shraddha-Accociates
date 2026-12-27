import { describe, expect, it } from 'vitest'

import {
  createAdminSchema,
  loginSchema,
  parsePhoneList,
  sanitizeAdminReturnPath,
  updateAdminSchema,
} from '@/features/admin-auth/schemas'

describe('admin-auth Zod schemas', () => {
  describe('loginSchema', () => {
    it('accepts valid email and password', () => {
      const result = loginSchema.safeParse({
        email: '  nareshkumareldeco@gmail.com  ',
        password: 'DevPartner!2026',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.email).toBe('nareshkumareldeco@gmail.com')
      }
    })

    it('rejects empty or invalid email and empty password', () => {
      const empty = loginSchema.safeParse({ email: '', password: '' })
      expect(empty.success).toBe(false)

      const badEmail = loginSchema.safeParse({ email: 'not-an-email', password: 'secret' })
      expect(badEmail.success).toBe(false)
    })
  })

  describe('createAdminSchema', () => {
    it('accepts a valid admin creation payload with >= 10 char password', () => {
      const result = createAdminSchema.safeParse({
        full_name: 'Amit Sharma',
        email: 'Amit.Sharma@Example.com',
        phones: ['9811001122', '+91 9811001133'],
        role: 'partner_admin',
        password: 'StrongPassword!1',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.email).toBe('amit.sharma@example.com')
      }
    })

    it('rejects passwords shorter than 10 characters', () => {
      const result = createAdminSchema.safeParse({
        full_name: 'Amit Sharma',
        email: 'amit@example.com',
        phones: ['9811001122'],
        role: 'partner_admin',
        password: 'short123',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues.some((i) => i.path[0] === 'password')).toBe(true)
      }
    })

    it('rejects empty phones array and invalid phone numbers', () => {
      const noPhone = createAdminSchema.safeParse({
        full_name: 'Amit Sharma',
        email: 'amit@example.com',
        phones: [],
        role: 'partner_admin',
        password: 'StrongPassword!1',
      })
      expect(noPhone.success).toBe(false)

      const shortPhone = createAdminSchema.safeParse({
        full_name: 'Amit Sharma',
        email: 'amit@example.com',
        phones: ['12345'],
        role: 'partner_admin',
        password: 'StrongPassword!1',
      })
      expect(shortPhone.success).toBe(false)
    })

    it('rejects unknown roles', () => {
      const result = createAdminSchema.safeParse({
        full_name: 'Amit Sharma',
        email: 'amit@example.com',
        phones: ['9811001122'],
        role: 'owner',
        password: 'StrongPassword!1',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('updateAdminSchema', () => {
    it('validates UUID id and updated partner fields', () => {
      const valid = updateAdminSchema.safeParse({
        id: '22222222-2222-4222-8222-222222222201',
        full_name: 'Naresh Kumar',
        phones: ['7838683434'],
        role: 'super_admin',
      })
      expect(valid.success).toBe(true)

      const badId = updateAdminSchema.safeParse({
        id: 'not-a-uuid',
        full_name: 'Naresh Kumar',
        phones: ['7838683434'],
        role: 'super_admin',
      })
      expect(badId.success).toBe(false)
    })
  })

  describe('helpers', () => {
    it('parsePhoneList trims and ignores empty entries', () => {
      expect(parsePhoneList(' 9899009222, , 9899668626 , ')).toEqual(['9899009222', '9899668626'])
    })

    it('sanitizeAdminReturnPath allows only safe internal /admin routes', () => {
      expect(sanitizeAdminReturnPath('/admin/team')).toBe('/admin/team')
      expect(sanitizeAdminReturnPath('/admin?tab=overview')).toBe('/admin?tab=overview')
      expect(sanitizeAdminReturnPath('/admin/login')).toBe('/admin')
      expect(sanitizeAdminReturnPath('//evil.com/admin')).toBe('/admin')
      expect(sanitizeAdminReturnPath('https://evil.com')).toBe('/admin')
      expect(sanitizeAdminReturnPath('/')).toBe('/admin')
      expect(sanitizeAdminReturnPath(null)).toBe('/admin')
    })
  })
})
