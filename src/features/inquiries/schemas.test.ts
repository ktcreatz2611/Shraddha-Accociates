import { describe, expect, it } from 'vitest'

import {
  type FilterableInquiryItem,
  filterInquiries,
  inquiryFormSchema,
} from '@/features/inquiries/schemas'

describe('inquiryFormSchema', () => {
  it('accepts valid Indian mobile number formats and normalizes to 10 digits', () => {
    const samples = ['9876543210', '+91 98765 43210', '91-9876543210', '09876543210']
    for (const rawPhone of samples) {
      const result = inquiryFormSchema.safeParse({
        client_name: '  Aarav Mehta  ',
        client_phone: rawPhone,
        inquiry_type: 'callback',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.client_name).toBe('Aarav Mehta')
        expect(result.data.client_phone).toBe('9876543210')
      }
    }
  })

  it('rejects invalid phone numbers', () => {
    const invalidPhones = ['12345', '5876543210', 'abcdefghij', '9876543210999']
    for (const rawPhone of invalidPhones) {
      const result = inquiryFormSchema.safeParse({
        client_name: 'Aarav Mehta',
        client_phone: rawPhone,
        inquiry_type: 'callback',
      })
      expect(result.success).toBe(false)
    }
  })

  it('requires a future ISO date/time when inquiry_type is site_visit', () => {
    const missingDate = inquiryFormSchema.safeParse({
      client_name: 'Priya Verma',
      client_phone: '9811122233',
      inquiry_type: 'site_visit',
    })
    expect(missingDate.success).toBe(false)

    const pastDate = inquiryFormSchema.safeParse({
      client_name: 'Priya Verma',
      client_phone: '9811122233',
      inquiry_type: 'site_visit',
      preferred_visit_at: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    })
    expect(pastDate.success).toBe(false)

    const futureDateIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    const validVisit = inquiryFormSchema.safeParse({
      client_name: 'Priya Verma',
      client_phone: '9811122233',
      inquiry_type: 'site_visit',
      preferred_visit_at: futureDateIso,
    })
    expect(validVisit.success).toBe(true)
    if (validVisit.success) {
      expect(validVisit.data.preferred_visit_at).toBe(futureDateIso)
    }
  })

  it('allows honeypot submissions without failing preferred_visit_at rule so server returns silent 200', () => {
    const result = inquiryFormSchema.safeParse({
      client_name: 'Bot User',
      client_phone: '9811122233',
      inquiry_type: 'site_visit',
      website_url: 'https://spam.example.com',
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.website_url).toBe('https://spam.example.com')
    }
  })

  it('treats empty optional strings as undefined and validates message length', () => {
    const ok = inquiryFormSchema.safeParse({
      client_name: 'Rohan Gupta',
      client_phone: '8800112233',
      client_email: '   ',
      property_id: '',
      message: '   ',
      inquiry_type: 'general',
    })
    expect(ok.success).toBe(true)
    if (ok.success) {
      expect(ok.data.client_email).toBeUndefined()
      expect(ok.data.property_id).toBeUndefined()
      expect(ok.data.message).toBeUndefined()
    }

    const tooLong = inquiryFormSchema.safeParse({
      client_name: 'Rohan Gupta',
      client_phone: '8800112233',
      inquiry_type: 'general',
      message: 'a'.repeat(1501),
    })
    expect(tooLong.success).toBe(false)
  })
})

describe('filterInquiries', () => {
  const sampleItems: FilterableInquiryItem[] = [
    {
      id: '1',
      client_name: 'Neha Singh',
      client_phone: '9810011122',
      client_email: 'neha@example.com',
      inquiry_type: 'site_visit',
      status: 'new',
      message: 'Interested in 3BHK Alpha-1',
      assigned_partner_id: 'p-rahul',
      property_title: 'Sunlit 3BHK Alpha-1',
    },
    {
      id: '2',
      client_name: 'Vikram Rao',
      client_phone: '9911223344',
      client_email: null,
      inquiry_type: 'callback',
      status: 'contacted',
      message: 'Call back after 6 PM',
      assigned_partner_id: 'p-naresh',
      property_title: 'Executive Office MSX',
    },
    {
      id: '3',
      client_name: 'Karan Malik',
      client_phone: '7700112233',
      client_email: 'karan@example.com',
      inquiry_type: 'general',
      status: 'closed',
      message: 'Industrial warehouse rates',
      assigned_partner_id: 'p-rahul',
      property_title: null,
    },
  ]

  it('filters by status, type, assignment (mine / specific), and search', () => {
    expect(
      filterInquiries(sampleItems, { status: 'new', type: 'all', assignment: 'all', search: '' }, 'p-rahul').map(
        (i) => i.id,
      ),
    ).toEqual(['1'])

    expect(
      filterInquiries(
        sampleItems,
        { status: 'all', type: 'callback', assignment: 'all', search: '' },
        'p-rahul',
      ).map((i) => i.id),
    ).toEqual(['2'])

    expect(
      filterInquiries(
        sampleItems,
        { status: 'all', type: 'all', assignment: 'mine', search: '' },
        'p-rahul',
      ).map((i) => i.id),
    ).toEqual(['1', '3'])

    expect(
      filterInquiries(
        sampleItems,
        { status: 'all', type: 'all', assignment: 'p-naresh', search: '' },
        'p-rahul',
      ).map((i) => i.id),
    ).toEqual(['2'])

    expect(
      filterInquiries(
        sampleItems,
        { status: 'all', type: 'all', assignment: 'all', search: '99112 23344' },
        null,
      ).map((i) => i.id),
    ).toEqual(['2'])

    expect(
      filterInquiries(
        sampleItems,
        { status: 'all', type: 'all', assignment: 'all', search: 'warehouse' },
        null,
      ).map((i) => i.id),
    ).toEqual(['3'])
  })
})
