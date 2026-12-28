import { describe, expect, it } from 'vitest'

import {
  doesPropertyMatchAlert,
  propertyAlertFormSchema,
} from '@/features/properties/alertMatcher'

describe('propertyAlertFormSchema', () => {
  it('validates and normalizes valid alert input', () => {
    const parsed = propertyAlertFormSchema.safeParse({
      client_name: '  Amit Sharma  ',
      client_email: 'AMIT@EXAMPLE.COM',
      client_phone: '+91 98765 43210',
      category: 'residential',
      transaction_type: 'sale',
      max_price_inr: '12000000',
      min_bedrooms: '3',
      sector_location: 'Alpha-1',
    })

    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data.client_name).toBe('Amit Sharma')
      expect(parsed.data.client_email).toBe('amit@example.com')
      expect(parsed.data.client_phone).toBe('9876543210')
      expect(parsed.data.max_price_inr).toBe(12000000)
      expect(parsed.data.min_bedrooms).toBe(3)
    }
  })

  it('rejects invalid email and invalid Indian phone number', () => {
    const parsed = propertyAlertFormSchema.safeParse({
      client_name: 'A',
      client_email: 'not-an-email',
      client_phone: '12345',
    })

    expect(parsed.success).toBe(false)
    if (!parsed.success) {
      const fields = parsed.error.issues.map((i) => i.path[0])
      expect(fields).toContain('client_name')
      expect(fields).toContain('client_email')
      expect(fields).toContain('client_phone')
    }
  })
})

describe('doesPropertyMatchAlert', () => {
  const sampleProp = {
    category: 'residential',
    transaction_type: 'sale',
    price_inr: 10500000,
    bedrooms: 3,
    sector_location: 'Alpha-1, Greater Noida',
  }

  it('matches when all specified criteria pass (including case-insensitive sector)', () => {
    expect(
      doesPropertyMatchAlert(sampleProp, {
        is_active: true,
        category: 'residential',
        transaction_type: 'sale',
        max_price_inr: 12000000,
        min_bedrooms: 3,
        sector_location: 'alpha-1',
      }),
    ).toBe(true)
  })

  it('rejects inactive alerts or mismatched category/price/bedrooms/sector', () => {
    expect(
      doesPropertyMatchAlert(sampleProp, {
        is_active: false,
        category: null,
        transaction_type: null,
        max_price_inr: null,
        min_bedrooms: null,
        sector_location: null,
      }),
    ).toBe(false)

    expect(
      doesPropertyMatchAlert(sampleProp, {
        is_active: true,
        category: 'commercial',
        transaction_type: null,
        max_price_inr: null,
        min_bedrooms: null,
        sector_location: null,
      }),
    ).toBe(false)

    expect(
      doesPropertyMatchAlert(sampleProp, {
        is_active: true,
        category: null,
        transaction_type: null,
        max_price_inr: 9000000,
        min_bedrooms: null,
        sector_location: null,
      }),
    ).toBe(false)

    expect(
      doesPropertyMatchAlert(sampleProp, {
        is_active: true,
        category: null,
        transaction_type: null,
        max_price_inr: null,
        min_bedrooms: 4,
        sector_location: null,
      }),
    ).toBe(false)

    expect(
      doesPropertyMatchAlert(sampleProp, {
        is_active: true,
        category: null,
        transaction_type: null,
        max_price_inr: null,
        min_bedrooms: null,
        sector_location: 'Ecotech-III',
      }),
    ).toBe(false)
  })
})
