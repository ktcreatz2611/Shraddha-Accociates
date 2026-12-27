const INDIAN_MOBILE_RE = /^[6-9]\d{9}$/

/**
 * Normalizes an Indian phone number string to a 10-digit mobile number (without `+91`).
 * Returns `null` if the input cannot be parsed as a valid Indian mobile number.
 */
export function normalizeIndianPhone(raw: string | null | undefined): string | null {
  if (!raw) return null
  const digits = raw.replace(/\D+/g, '')
  if (digits.length === 10 && INDIAN_MOBILE_RE.test(digits)) {
    return digits
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    const stripped = digits.slice(1)
    return INDIAN_MOBILE_RE.test(stripped) ? stripped : null
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    const stripped = digits.slice(2)
    return INDIAN_MOBILE_RE.test(stripped) ? stripped : null
  }
  return null
}

/**
 * Constructs a `tel:+91<10-digit>` href for click-to-call actions.
 */
export function buildTelHref(rawPhone: string | null | undefined): string | null {
  const normalized = normalizeIndianPhone(rawPhone)
  return normalized ? `tel:+91${normalized}` : null
}

/**
 * Constructs a URL-encoded WhatsApp deep link (`https://wa.me/91<phone>?text=...`).
 */
export function buildWhatsAppUrl(
  rawPhone: string | null | undefined,
  message: string,
): string | null {
  const normalized = normalizeIndianPhone(rawPhone)
  if (!normalized) return null
  const encodedText = encodeURIComponent(message.trim())
  return `https://wa.me/91${normalized}?text=${encodedText}`
}

export interface PropertyWhatsAppMessageInput {
  title: string
  sector: string
  priceLabel: string
  slug: string
  partnerName?: string
}

/**
 * Formats a polite pre-filled buyer inquiry message for WhatsApp deep links.
 */
export function buildPropertyWhatsAppMessage({
  title,
  sector,
  priceLabel,
  slug,
  partnerName,
}: PropertyWhatsAppMessageInput): string {
  const greeting = partnerName ? `Hello ${partnerName},` : 'Hello Shraddha Associates,'
  return `${greeting} I am interested in "${title}" in ${sector} (${priceLabel}). Reference: ${slug}. Please share more details and site-visit availability.`
}
