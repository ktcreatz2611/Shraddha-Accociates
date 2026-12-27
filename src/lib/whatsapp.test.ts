import { describe, expect, it } from 'vitest'

import {
  buildPropertyWhatsAppMessage,
  buildTelHref,
  buildWhatsAppUrl,
  normalizeIndianPhone,
} from '@/lib/whatsapp'

describe('whatsapp helpers', () => {
  it('normalizes valid Indian mobile phone formats to 10 digits', () => {
    expect(normalizeIndianPhone('7838683434')).toBe('7838683434')
    expect(normalizeIndianPhone('+91 98990 09222')).toBe('9899009222')
    expect(normalizeIndianPhone('91-7903450833')).toBe('7903450833')
    expect(normalizeIndianPhone('09899668626')).toBe('9899668626')
  })

  it('rejects invalid phone numbers cleanly', () => {
    expect(normalizeIndianPhone('12345')).toBeNull()
    expect(normalizeIndianPhone('5123456789')).toBeNull()
    expect(normalizeIndianPhone('')).toBeNull()
    expect(normalizeIndianPhone(null)).toBeNull()
  })

  it('builds URL-encoded wa.me deep links with +91 country code', () => {
    const url = buildWhatsAppUrl('7838683434', 'Hello & welcome? Checking Alpha-1 3BHK!')
    expect(url).toBe(
      'https://wa.me/917838683434?text=Hello%20%26%20welcome%3F%20Checking%20Alpha-1%203BHK!',
    )
    expect(buildWhatsAppUrl('bad-phone', 'Hello')).toBeNull()
  })

  it('builds tel:+91 links safely', () => {
    expect(buildTelHref('9899009222')).toBe('tel:+919899009222')
    expect(buildTelHref('+91 79034-50833')).toBe('tel:+917903450833')
    expect(buildTelHref('111')).toBeNull()
  })

  it('formats a structured property WhatsApp message', () => {
    const msg = buildPropertyWhatsAppMessage({
      title: 'Sunlit 3BHK Corner Residence — Alpha-1',
      sector: 'Alpha-1',
      priceLabel: '₹1.15 Cr',
      slug: 'alpha-1-sunlit-3bhk-apartment',
      partnerName: 'Naresh Kumar',
    })
    expect(msg).toContain('Hello Naresh Kumar,')
    expect(msg).toContain('Sunlit 3BHK Corner Residence — Alpha-1')
    expect(msg).toContain('₹1.15 Cr')
    expect(msg).toContain('alpha-1-sunlit-3bhk-apartment')
  })
})
