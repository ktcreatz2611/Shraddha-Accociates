import { describe, expect, it } from 'vitest'

import { OFFICE_ADDRESS } from '@/lib/constants'
import {
  buildSiteVisitIcs,
  escapeIcsText,
  foldIcsLine,
  formatIcsUtcTimestamp,
} from '@/lib/icsGenerator'

describe('icsGenerator', () => {
  it('formats UTC timestamps according to RFC 5545', () => {
    const date = new Date('2027-01-15T10:30:45.000Z')
    expect(formatIcsUtcTimestamp(date)).toBe('20270115T103045Z')
  })

  it('escapes backslashes, semicolons, commas, and newlines', () => {
    expect(escapeIcsText('Plot A\\B, Sector 1; Floor 2\nBring ID\r\nThanks')).toBe(
      'Plot A\\\\B\\, Sector 1\\; Floor 2\\nBring ID\\nThanks',
    )
  })

  it('folds lines longer than 75 UTF-8 octets using CRLF + single space', () => {
    const longLine = `DESCRIPTION:${'Greater Noida Alpha-1 Luxury Residence — '.repeat(4)}`
    const folded = foldIcsLine(longLine)
    const parts = folded.split('\r\n')
    expect(parts.length).toBeGreaterThan(1)
    for (let i = 0; i < parts.length; i += 1) {
      const part = parts[i] ?? ''
      expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75)
      if (i > 0) {
        expect(part.startsWith(' ')).toBe(true)
      }
    }
  })

  it('builds a valid RFC 5545 calendar invite with strict CRLF endings and 1-hour default duration', () => {
    const ics = buildSiteVisitIcs({
      inquiryId: '12345678-1234-4123-8123-1234567890ab',
      startAt: '2027-01-20T05:30:00.000Z',
      propertyTitle: 'Sunlit 3BHK, Alpha-1; Corner',
      propertyAddress: 'Block C, Alpha-1, Greater Noida, UP',
      partnerName: 'Naresh Kumar',
      partnerPhone: '7838683434',
      clientName: 'Ananya Sharma',
      notes: 'Prefer ground floor parking inspection',
      now: new Date('2027-01-10T08:00:00.000Z'),
    })

    // Strict CRLF line endings everywhere (no bare LF)
    expect(ics.endsWith('\r\n')).toBe(true)
    const withoutCrlf = ics.replace(/\r\n/g, '')
    expect(withoutCrlf.includes('\n')).toBe(false)
    expect(withoutCrlf.includes('\r')).toBe(false)

    // Unfold lines for logical property assertions
    const unfolded = ics.replace(/\r\n /g, '')
    expect(unfolded).toContain('BEGIN:VCALENDAR\r\n')
    expect(unfolded).toContain('VERSION:2.0\r\n')
    expect(unfolded).toContain('BEGIN:VEVENT\r\n')
    expect(unfolded).toContain('UID:visit-12345678-1234-4123-8123-1234567890ab@shraddhaassociates.local\r\n')
    expect(unfolded).toContain('DTSTAMP:20270110T080000Z\r\n')
    expect(unfolded).toContain('DTSTART:20270120T053000Z\r\n')
    expect(unfolded).toContain('DTEND:20270120T063000Z\r\n')
    expect(unfolded).toContain('SUMMARY:Site Visit: Sunlit 3BHK\\, Alpha-1\\; Corner — Shraddha Associates\r\n')
    expect(unfolded).toContain('LOCATION:Block C\\, Alpha-1\\, Greater Noida\\, UP\r\n')
    expect(unfolded).toContain('Assigned Partner: Naresh Kumar')
    expect(unfolded).toContain('Partner Phone: 7838683434')
    expect(unfolded).toContain('END:VEVENT\r\n')
    expect(unfolded).toContain('END:VCALENDAR\r\n')
  })

  it('falls back to MSX Tower-2 office address when propertyAddress is omitted', () => {
    const ics = buildSiteVisitIcs({
      startAt: '2027-02-01T10:00:00.000Z',
      partnerName: 'Rahul Kumar',
      partnerPhone: '7903450833',
      now: new Date('2027-01-10T08:00:00.000Z'),
    })

    const unfolded = ics.replace(/\r\n /g, '')
    expect(unfolded).toContain(`LOCATION:${escapeIcsText(OFFICE_ADDRESS)}\r\n`)
    expect(unfolded).toContain('SUMMARY:Property Site Visit — Shraddha Associates\r\n')
  })

  it('throws on invalid visit date', () => {
    expect(() =>
      buildSiteVisitIcs({
        startAt: 'not-a-valid-date',
      }),
    ).toThrow(/Invalid site visit start date/i)
  })
})
