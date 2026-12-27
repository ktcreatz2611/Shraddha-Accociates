import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  computeResizeDimensions,
  DEFAULT_MAX_WIDTH_PX,
  detectImageMimeFromMagicBytes,
  getMaxWidthForMediaType,
  ImageProcessingError,
  MAX_RAW_IMAGE_BYTES,
  PANORAMA_MAX_WIDTH_PX,
  processImageForUpload,
  validateImageFile,
  WATERMARK_TEXT,
} from '@/lib/imageProcessor'

const JPEG_HEADER = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46])
const PNG_HEADER = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00])
const WEBP_HEADER = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
])
const AVIF_HEADER = new Uint8Array([
  0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66,
])
const SVG_HEADER = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')

function makeFile(bytes: Uint8Array, name: string, type: string): File {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return new File([copy.buffer], name, { type })
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('imageProcessor magic-byte & size validation', () => {
  it('detects JPEG, PNG, WebP, and AVIF headers accurately', () => {
    expect(detectImageMimeFromMagicBytes(JPEG_HEADER)).toBe('image/jpeg')
    expect(detectImageMimeFromMagicBytes(PNG_HEADER)).toBe('image/png')
    expect(detectImageMimeFromMagicBytes(WEBP_HEADER)).toBe('image/webp')
    expect(detectImageMimeFromMagicBytes(AVIF_HEADER)).toBe('image/avif')
    expect(detectImageMimeFromMagicBytes(SVG_HEADER)).toBeNull()
  })

  it('accepts valid JPEG, PNG, WebP, and AVIF files with matching headers', async () => {
    await expect(validateImageFile(makeFile(JPEG_HEADER, 'a.jpg', 'image/jpeg'))).resolves.toBe(
      'image/jpeg',
    )
    await expect(validateImageFile(makeFile(PNG_HEADER, 'b.png', 'image/png'))).resolves.toBe(
      'image/png',
    )
    await expect(validateImageFile(makeFile(WEBP_HEADER, 'c.webp', 'image/webp'))).resolves.toBe(
      'image/webp',
    )
    await expect(validateImageFile(makeFile(AVIF_HEADER, 'd.avif', 'image/avif'))).resolves.toBe(
      'image/avif',
    )
  })

  it('rejects unsupported MIME types (e.g., SVG, PDF) with a clean message', async () => {
    const svg = makeFile(SVG_HEADER, 'evil.svg', 'image/svg+xml')
    await expect(validateImageFile(svg)).rejects.toThrowError(/unsupported type/i)
  })

  it('rejects spoofed files where MIME does not match magic-byte header', async () => {
    const spoofed = makeFile(SVG_HEADER, 'fake.jpg', 'image/jpeg')
    await expect(validateImageFile(spoofed)).rejects.toThrowError(/failed image header/i)

    const mismatch = makeFile(PNG_HEADER, 'wrong.jpg', 'image/jpeg')
    await expect(validateImageFile(mismatch)).rejects.toThrowError(/declares "image\/jpeg"/i)
  })

  it('rejects files larger than 15 MB', async () => {
    const oversized = makeFile(JPEG_HEADER, 'huge.jpg', 'image/jpeg')
    Object.defineProperty(oversized, 'size', { value: MAX_RAW_IMAGE_BYTES + 1 })
    await expect(validateImageFile(oversized)).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof ImageProcessingError &&
        err.code === 'FILE_TOO_LARGE' &&
        err.message.includes('15 MB'),
    )
  })
})

describe('imageProcessor resize bounds', () => {
  it('uses 1600px max width for photo/floor_plan and 2400px for panorama_360', () => {
    expect(getMaxWidthForMediaType('photo')).toBe(DEFAULT_MAX_WIDTH_PX)
    expect(getMaxWidthForMediaType('floor_plan')).toBe(DEFAULT_MAX_WIDTH_PX)
    expect(getMaxWidthForMediaType('panorama_360')).toBe(PANORAMA_MAX_WIDTH_PX)
  })

  it('scales proportionally without upscaling smaller images', () => {
    expect(computeResizeDimensions(3200, 2400, 1600)).toEqual({ width: 1600, height: 1200 })
    expect(computeResizeDimensions(4800, 2400, 2400)).toEqual({ width: 2400, height: 1200 })
    expect(computeResizeDimensions(1200, 800, 1600)).toEqual({ width: 1200, height: 800 })
  })
})

describe('processImageForUpload canvas pipeline', () => {
  it('draws resized image, stamps watermark, and falls back to JPEG if WebP export is unavailable', async () => {
    const drawImage = vi.fn()
    const fillText = vi.fn()
    const save = vi.fn()
    const restore = vi.fn()
    const mockCtx = {
      drawImage,
      fillText,
      save,
      restore,
      font: '',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      shadowColor: '',
      shadowBlur: 0,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
      fillStyle: '',
    } as unknown as CanvasRenderingContext2D

    const toBlobMock = vi.fn(
      (callback: BlobCallback, mimeType?: string) => {
        if (mimeType === 'image/webp') {
          // Simulate browser returning PNG when WebP canvas encoding is unsupported.
          callback(new Blob([new Uint8Array(64)], { type: 'image/png' }))
          return
        }
        callback(new Blob([new Uint8Array(128)], { type: 'image/jpeg' }))
      },
    )

    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => mockCtx),
      toBlob: toBlobMock,
    } as unknown as HTMLCanvasElement

    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      if (tagName === 'canvas') return fakeCanvas
      throw new Error(`Unexpected createElement call in canvas test: ${tagName}`)
    })

    const closeBitmap = vi.fn()
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockResolvedValue({ width: 3200, height: 1600, close: closeBitmap }),
    )

    const file = makeFile(JPEG_HEADER, 'living room.jpg', 'image/jpeg')
    const result = await processImageForUpload(file, 'photo')

    expect(fakeCanvas.width).toBe(1600)
    expect(fakeCanvas.height).toBe(800)
    expect(drawImage).toHaveBeenCalledTimes(1)
    expect(fillText).toHaveBeenCalledWith(WATERMARK_TEXT, expect.any(Number), expect.any(Number))
    expect(closeBitmap).toHaveBeenCalledTimes(1)
    expect(result.mimeType).toBe('image/jpeg')
    expect(result.fileName).toBe('living-room.jpg')
    expect(result.width).toBe(1600)
    expect(result.height).toBe(800)
  })
})
