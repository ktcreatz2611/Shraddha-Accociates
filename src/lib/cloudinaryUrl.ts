const CLOUDINARY_HOST = 'res.cloudinary.com'
const UPLOAD_SEGMENT = '/image/upload/'

/**
 * Safely injects responsive Cloudinary delivery transforms (`f_auto,q_auto,w_<width>`)
 * ONLY on valid `https://res.cloudinary.com/.../image/upload/...` URLs.
 * Returns the original URL untouched for non-Cloudinary or dev placeholder URLs,
 * and returns `null` for empty or unsafe schemes.
 */
export function getResponsiveCloudinaryUrl(
  rawUrl: string | null | undefined,
  width: number,
): string | null {
  if (!rawUrl) return null
  const trimmed = rawUrl.trim()
  if (!trimmed) return null

  const safeWidth = Math.min(2400, Math.max(120, Math.round(Number.isFinite(width) ? width : 800)))

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    // Allow relative safe paths untouched (e.g. local static assets)
    if (trimmed.startsWith('/')) {
      return trimmed
    }
    return null
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null
  }

  if (parsed.protocol !== 'https:' || parsed.hostname.toLowerCase() !== CLOUDINARY_HOST) {
    return trimmed
  }

  const segmentIndex = parsed.pathname.indexOf(UPLOAD_SEGMENT)
  if (segmentIndex === -1) {
    return trimmed
  }

  const prefix = parsed.pathname.slice(0, segmentIndex + UPLOAD_SEGMENT.length)
  const rest = parsed.pathname.slice(segmentIndex + UPLOAD_SEGMENT.length)
  if (!rest) {
    return trimmed
  }

  // Avoid double-injecting if the URL already carries f_auto/q_auto transforms
  const firstSegment = rest.split('/')[0] ?? ''
  if (/(^|,)(f_auto|q_auto|w_\d+)/.test(firstSegment)) {
    return trimmed
  }

  parsed.pathname = `${prefix}f_auto,q_auto,w_${String(safeWidth)}/${rest}`
  return parsed.toString()
}

/**
 * Checks whether a URL is a valid Cloudinary image upload URL suitable for `srcSet` transforms.
 */
export function isCloudinaryUploadUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl) return false
  try {
    const parsed = new URL(rawUrl.trim())
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname.toLowerCase() === CLOUDINARY_HOST &&
      parsed.pathname.includes(UPLOAD_SEGMENT)
    )
  } catch {
    return false
  }
}

/**
 * Builds a responsive `srcSet` string for Cloudinary URLs across standard breakpoints.
 */
export function buildCloudinarySrcSet(
  rawUrl: string | null | undefined,
  widths: readonly number[] = [480, 800, 1200],
): string | undefined {
  if (!isCloudinaryUploadUrl(rawUrl)) return undefined
  const entries = widths
    .map((width) => {
      const transformed = getResponsiveCloudinaryUrl(rawUrl, width)
      return transformed ? `${transformed} ${String(width)}w` : null
    })
    .filter((entry): entry is string => entry !== null)
  return entries.length > 0 ? entries.join(', ') : undefined
}
