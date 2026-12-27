import { describe, expect, it } from 'vitest'

import {
  buildCloudinarySrcSet,
  getResponsiveCloudinaryUrl,
  isCloudinaryUploadUrl,
} from '@/lib/cloudinaryUrl'

describe('cloudinaryUrl helpers', () => {
  it('injects f_auto,q_auto,w_<width> on valid res.cloudinary.com image upload URLs', () => {
    const raw =
      'https://res.cloudinary.com/shraddha/image/upload/v1700000000/shraddha-associates/prop-1/living.webp'

    expect(getResponsiveCloudinaryUrl(raw, 800)).toBe(
      'https://res.cloudinary.com/shraddha/image/upload/f_auto,q_auto,w_800/v1700000000/shraddha-associates/prop-1/living.webp',
    )
    expect(getResponsiveCloudinaryUrl(raw, 480)).toBe(
      'https://res.cloudinary.com/shraddha/image/upload/f_auto,q_auto,w_480/v1700000000/shraddha-associates/prop-1/living.webp',
    )
    expect(isCloudinaryUploadUrl(raw)).toBe(true)
  })

  it('clamps extreme widths safely', () => {
    const raw = 'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg'
    expect(getResponsiveCloudinaryUrl(raw, 50)).toContain('/f_auto,q_auto,w_120/')
    expect(getResponsiveCloudinaryUrl(raw, 9999)).toContain('/f_auto,q_auto,w_2400/')
  })

  it('does not double-inject transforms when already present', () => {
    const alreadyTransformed =
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_600/v1/sample.jpg'
    expect(getResponsiveCloudinaryUrl(alreadyTransformed, 1200)).toBe(alreadyTransformed)
  })

  it('passes non-Cloudinary URLs and relative paths through untouched', () => {
    const external = 'https://images.example.org/property/photo.jpg'
    expect(getResponsiveCloudinaryUrl(external, 800)).toBe(external)
    expect(isCloudinaryUploadUrl(external)).toBe(false)
    expect(buildCloudinarySrcSet(external)).toBeUndefined()

    expect(getResponsiveCloudinaryUrl('/images/fallback.svg', 600)).toBe('/images/fallback.svg')
  })

  it('returns null for empty, malformed, or unsafe schemes', () => {
    expect(getResponsiveCloudinaryUrl('', 800)).toBeNull()
    expect(getResponsiveCloudinaryUrl(null, 800)).toBeNull()
    expect(getResponsiveCloudinaryUrl('javascript:alert(1)', 800)).toBeNull()
    expect(getResponsiveCloudinaryUrl('data:image/png;base64,abc', 800)).toBeNull()
  })

  it('builds a responsive srcSet string only for valid Cloudinary URLs', () => {
    const raw = 'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg'
    const srcSet = buildCloudinarySrcSet(raw, [480, 800])
    expect(srcSet).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_480/v1/sample.jpg 480w, https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_800/v1/sample.jpg 800w',
    )
  })
})
