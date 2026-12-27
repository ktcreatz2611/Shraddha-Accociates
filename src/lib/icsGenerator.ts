import { OFFICE_ADDRESS } from '@/lib/constants'

const CRLF = '\r\n'
const MAX_OCTETS_PER_LINE = 75
const DEFAULT_DURATION_MINUTES = 60

export interface SiteVisitIcsInput {
  inquiryId?: string | null
  startAt: string | Date
  durationMinutes?: number
  propertyTitle?: string | null
  propertyAddress?: string | null
  partnerName?: string | null
  partnerPhone?: string | null
  clientName?: string | null
  notes?: string | null
  now?: Date
}

/**
 * Formats a `Date` as an RFC 5545 UTC timestamp (`YYYYMMDDTHHMMSSZ`).
 */
export function formatIcsUtcTimestamp(date: Date): string {
  const year = String(date.getUTCFullYear()).padStart(4, '0')
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  const hours = String(date.getUTCHours()).padStart(2, '0')
  const minutes = String(date.getUTCMinutes()).padStart(2, '0')
  const seconds = String(date.getUTCSeconds()).padStart(2, '0')
  return `${year}${month}${day}T${hours}${minutes}${seconds}Z`
}

/**
 * Escapes RFC 5545 TEXT property characters (`\`, `;`, `,`, and line breaks).
 */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n/g, '\\n')
    .replace(/\r/g, '\\n')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
}

/**
 * Folds an RFC 5545 content line to <= 75 UTF-8 octets using CRLF + single space continuations,
 * without splitting multi-byte Unicode characters.
 */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder()
  if (encoder.encode(line).length <= MAX_OCTETS_PER_LINE) {
    return line
  }

  const segments: string[] = []
  let current = ''
  let currentBytes = 0

  for (const char of line) {
    const charBytes = encoder.encode(char).length
    const limit = segments.length === 0 ? MAX_OCTETS_PER_LINE : MAX_OCTETS_PER_LINE - 1

    if (currentBytes + charBytes > limit && current.length > 0) {
      segments.push(current)
      current = char
      currentBytes = charBytes
    } else {
      current += char
      currentBytes += charBytes
    }
  }

  if (current.length > 0) {
    segments.push(current)
  }

  return segments.join(`${CRLF} `)
}

function buildSanitizedFilename(propertyTitle: string | null | undefined, start: Date): string {
  const datePart = `${String(start.getUTCFullYear())}-${String(start.getUTCMonth() + 1).padStart(2, '0')}-${String(start.getUTCDate()).padStart(2, '0')}`
  const baseSlug = (propertyTitle ?? 'shraddha-associates')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  return `site-visit-${baseSlug || 'shraddha-associates'}-${datePart}.ics`
}

/**
 * Generates an RFC 5545 `.ics` calendar invite string with strict CRLF (`\r\n`) line endings.
 */
export function buildSiteVisitIcs(input: SiteVisitIcsInput): string {
  const startDate = input.startAt instanceof Date ? input.startAt : new Date(input.startAt)
  if (Number.isNaN(startDate.getTime())) {
    throw new Error('Invalid site visit start date.')
  }

  const durationMinutes =
    typeof input.durationMinutes === 'number' && input.durationMinutes > 0
      ? input.durationMinutes
      : DEFAULT_DURATION_MINUTES
  const endDate = new Date(startDate.getTime() + durationMinutes * 60 * 1000)
  const stampDate = input.now ?? new Date()

  const summary = input.propertyTitle
    ? `Site Visit: ${input.propertyTitle} — Shraddha Associates`
    : 'Property Site Visit — Shraddha Associates'

  const rawAddress = input.propertyAddress?.trim()
  const location = rawAddress && rawAddress.length > 0 ? rawAddress : OFFICE_ADDRESS

  const descriptionLines: string[] = ['Property consultation & site visit with Shraddha Associates.']
  if (input.propertyTitle?.trim()) {
    descriptionLines.push(`Property: ${input.propertyTitle.trim()}`)
  }
  if (input.partnerName?.trim()) {
    descriptionLines.push(`Assigned Partner: ${input.partnerName.trim()}`)
  }
  if (input.partnerPhone?.trim()) {
    descriptionLines.push(`Partner Phone: ${input.partnerPhone.trim()}`)
  }
  if (input.clientName?.trim()) {
    descriptionLines.push(`Client: ${input.clientName.trim()}`)
  }
  if (input.notes?.trim()) {
    descriptionLines.push(`Notes: ${input.notes.trim()}`)
  }
  descriptionLines.push(`Office: ${OFFICE_ADDRESS}`)

  const cleanedUidToken = input.inquiryId?.trim().replace(/[^a-zA-Z0-9-]/g, '')
  const rawUidToken =
    cleanedUidToken && cleanedUidToken.length > 0
      ? cleanedUidToken
      : `${String(startDate.getTime())}-${String(stampDate.getTime())}`

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Shraddha Associates//Site Visit Scheduler//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:visit-${rawUidToken}@shraddhaassociates.local`,
    `DTSTAMP:${formatIcsUtcTimestamp(stampDate)}`,
    `DTSTART:${formatIcsUtcTimestamp(startDate)}`,
    `DTEND:${formatIcsUtcTimestamp(endDate)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `LOCATION:${escapeIcsText(location)}`,
    `DESCRIPTION:${escapeIcsText(descriptionLines.join('\n'))}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ]

  return `${lines.map(foldIcsLine).join(CRLF)}${CRLF}`
}

/**
 * Triggers a client-side `.ics` download without any server round-trip or external dependency.
 */
export function downloadSiteVisitIcs(input: SiteVisitIcsInput): string {
  const startDate = input.startAt instanceof Date ? input.startAt : new Date(input.startAt)
  const content = buildSiteVisitIcs(input)
  const filename = buildSanitizedFilename(input.propertyTitle, startDate)

  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)

  try {
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    anchor.rel = 'noopener'
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
  } finally {
    window.setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 1000)
  }

  return filename
}
