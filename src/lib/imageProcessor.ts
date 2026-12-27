/**
 * Zero-cost client-side image validation, EXIF/GPS stripping, resizing,
 * watermarking, and WebP compression pipeline using HTML5 Canvas.
 */

export const MAX_RAW_IMAGE_BYTES = 15 * 1024 * 1024 // 15 MB
export const DEFAULT_MAX_WIDTH_PX = 1600
export const PANORAMA_MAX_WIDTH_PX = 2400
export const TARGET_MAX_OUTPUT_BYTES = 300 * 1024 // 300 KB
export const WATERMARK_TEXT = 'Shraddha Associates'

export type SupportedImageMime = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif'
export type ProcessedMediaType = 'photo' | 'floor_plan' | 'panorama_360'

export const SUPPORTED_IMAGE_MIMES: readonly SupportedImageMime[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]

export class ImageProcessingError extends Error {
  readonly code:
    | 'FILE_TOO_LARGE'
    | 'UNSUPPORTED_MIME'
    | 'INVALID_MAGIC_BYTES'
    | 'DECODE_FAILED'
    | 'CANVAS_UNAVAILABLE'
    | 'ENCODE_FAILED'

  constructor(
    code:
      | 'FILE_TOO_LARGE'
      | 'UNSUPPORTED_MIME'
      | 'INVALID_MAGIC_BYTES'
      | 'DECODE_FAILED'
      | 'CANVAS_UNAVAILABLE'
      | 'ENCODE_FAILED',
    message: string,
  ) {
    super(message)
    this.name = 'ImageProcessingError'
    this.code = code
  }
}

export interface ResizeDimensions {
  width: number
  height: number
}

export interface ProcessedImageResult {
  blob: Blob
  fileName: string
  mimeType: 'image/webp' | 'image/jpeg'
  width: number
  height: number
  originalBytes: number
  processedBytes: number
}

function readAscii(bytes: Uint8Array, start: number, length: number): string {
  let out = ''
  for (let i = start; i < start + length && i < bytes.length; i += 1) {
    const code = bytes[i]
    if (code === undefined) break
    out += String.fromCharCode(code)
  }
  return out
}

/**
 * Detects image format strictly from binary magic-byte header (first 64 bytes).
 */
export function detectImageMimeFromMagicBytes(
  header: Uint8Array,
): SupportedImageMime | null {
  // JPEG: FF D8 FF
  if (header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
    return 'image/jpeg'
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    header.length >= 8 &&
    header[0] === 0x89 &&
    header[1] === 0x50 &&
    header[2] === 0x4e &&
    header[3] === 0x47 &&
    header[4] === 0x0d &&
    header[5] === 0x0a &&
    header[6] === 0x1a &&
    header[7] === 0x0a
  ) {
    return 'image/png'
  }

  // WebP: RIFF????WEBP
  if (
    header.length >= 12 &&
    readAscii(header, 0, 4) === 'RIFF' &&
    readAscii(header, 8, 4) === 'WEBP'
  ) {
    return 'image/webp'
  }

  // AVIF: ISO BMFF `ftyp` box with major or compatible brand `avif` or `avis`
  if (header.length >= 12 && readAscii(header, 4, 4) === 'ftyp') {
    const majorBrand = readAscii(header, 8, 4)
    if (majorBrand === 'avif' || majorBrand === 'avis') {
      return 'image/avif'
    }
    const boxSize =
      ((header[0] ?? 0) << 24) |
      ((header[1] ?? 0) << 16) |
      ((header[2] ?? 0) << 8) |
      (header[3] ?? 0)
    const scanLimit = Math.min(header.length, boxSize > 16 ? boxSize : header.length)
    for (let offset = 16; offset + 4 <= scanLimit; offset += 4) {
      const brand = readAscii(header, offset, 4)
      if (brand === 'avif' || brand === 'avis') {
        return 'image/avif'
      }
    }
  }

  return null
}

/**
 * Computes proportional dimensions constrained to `maxWidth` without upscaling smaller images.
 */
export function computeResizeDimensions(
  sourceWidth: number,
  sourceHeight: number,
  maxWidth: number,
): ResizeDimensions {
  if (sourceWidth <= 0 || sourceHeight <= 0 || maxWidth <= 0) {
    throw new ImageProcessingError('DECODE_FAILED', 'Image dimensions are invalid.')
  }
  if (sourceWidth <= maxWidth) {
    return { width: Math.round(sourceWidth), height: Math.round(sourceHeight) }
  }
  const scale = maxWidth / sourceWidth
  return {
    width: Math.round(maxWidth),
    height: Math.max(1, Math.round(sourceHeight * scale)),
  }
}

export function getMaxWidthForMediaType(mediaType: ProcessedMediaType): number {
  return mediaType === 'panorama_360' ? PANORAMA_MAX_WIDTH_PX : DEFAULT_MAX_WIDTH_PX
}

async function readHeaderBytes(file: File, byteCount: number): Promise<Uint8Array> {
  const slice = file.slice(0, byteCount)
  if (typeof slice.arrayBuffer === 'function') {
    const buffer = await slice.arrayBuffer()
    return new Uint8Array(buffer)
  }
  return await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(new Uint8Array(reader.result))
      } else {
        reject(new ImageProcessingError('DECODE_FAILED', `Could not read "${file.name}".`))
      }
    }
    reader.onerror = () => {
      reject(new ImageProcessingError('DECODE_FAILED', `Could not read "${file.name}".`))
    }
    reader.readAsArrayBuffer(slice)
  })
}

/**
 * Validates raw file size (<= 15 MB), declared MIME type, and actual magic-byte header.
 */
export async function validateImageFile(file: File): Promise<SupportedImageMime> {
  if (file.size > MAX_RAW_IMAGE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1)
    throw new ImageProcessingError(
      'FILE_TOO_LARGE',
      `"${file.name}" is ${sizeMb} MB. Maximum allowed raw image size is 15 MB.`,
    )
  }

  const declaredMime = file.type.toLowerCase()
  if (!SUPPORTED_IMAGE_MIMES.includes(declaredMime as SupportedImageMime)) {
    throw new ImageProcessingError(
      'UNSUPPORTED_MIME',
      `"${file.name}" has unsupported type "${declaredMime || 'unknown'}". Upload JPEG, PNG, WebP, or AVIF images only.`,
    )
  }

  const headerBytes = await readHeaderBytes(file, 64)
  const detectedMime = detectImageMimeFromMagicBytes(headerBytes)

  if (!detectedMime) {
    throw new ImageProcessingError(
      'INVALID_MAGIC_BYTES',
      `"${file.name}" failed image header verification. The file may be corrupted or spoofed.`,
    )
  }

  if (detectedMime !== declaredMime) {
    throw new ImageProcessingError(
      'INVALID_MAGIC_BYTES',
      `"${file.name}" declares "${declaredMime}" but its file header is "${detectedMime}". Upload rejected for safety.`,
    )
  }

  return detectedMime
}

function drawWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): void {
  const fontSize = Math.max(14, Math.min(34, Math.round(width * 0.024)))
  const paddingX = Math.max(14, Math.round(width * 0.022))
  const paddingY = Math.max(12, Math.round(height * 0.022))

  ctx.save()
  ctx.font = `600 ${String(fontSize)}px Inter, system-ui, -apple-system, sans-serif`
  ctx.textAlign = 'right'
  ctx.textBaseline = 'bottom'
  ctx.shadowColor = 'rgba(15, 30, 54, 0.55)'
  ctx.shadowBlur = 4
  ctx.shadowOffsetX = 0
  ctx.shadowOffsetY = 1
  ctx.fillStyle = 'rgba(248, 247, 244, 0.62)'
  ctx.fillText(WATERMARK_TEXT, width - paddingX, height - paddingY)
  ctx.restore()
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/webp' | 'image/jpeg',
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => {
        resolve(blob)
      },
      mimeType,
      quality,
    )
  })
}

async function decodeImage(file: File): Promise<{
  source: ImageBitmap | HTMLImageElement
  width: number
  height: number
  cleanup: () => void
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file)
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => {
          bitmap.close()
        },
      }
    } catch {
      // Fall through to HTMLImageElement loader.
    }
  }

  return await new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => {
          URL.revokeObjectURL(objectUrl)
        },
      })
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(
        new ImageProcessingError(
          'DECODE_FAILED',
          `Could not decode "${file.name}". Please upload a valid image.`,
        ),
      )
    }
    img.src = objectUrl
  })
}

function buildOutputFileName(originalName: string, mimeType: 'image/webp' | 'image/jpeg'): string {
  const baseName = originalName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-') || 'image'
  const ext = mimeType === 'image/webp' ? 'webp' : 'jpg'
  return `${baseName}.${ext}`
}

async function encodeWithinBudget(
  canvas: HTMLCanvasElement,
  targetBytes: number,
): Promise<{ blob: Blob; mimeType: 'image/webp' | 'image/jpeg' }> {
  const qualities = [0.86, 0.78, 0.7, 0.62, 0.54, 0.46, 0.4]
  let preferredMime: 'image/webp' | 'image/jpeg' = 'image/webp'
  let lastBlob: Blob | null = null

  for (let i = 0; i < qualities.length; i += 1) {
    const quality = qualities[i] ?? 0.4
    let blob = await canvasToBlob(canvas, preferredMime, quality)

    // Clean JPEG fallback if browser/headless canvas lacks WebP encoding support.
    if (i === 0 && blob?.type !== 'image/webp') {
      preferredMime = 'image/jpeg'
      blob = await canvasToBlob(canvas, preferredMime, quality)
    }

    if (!blob) {
      throw new ImageProcessingError(
        'ENCODE_FAILED',
        'Failed to compress image in browser canvas.',
      )
    }

    lastBlob = blob
    if (blob.size <= targetBytes) {
      return { blob, mimeType: preferredMime }
    }
  }

  if (!lastBlob) {
    throw new ImageProcessingError('ENCODE_FAILED', 'Failed to compress image in browser canvas.')
  }

  return { blob: lastBlob, mimeType: preferredMime }
}

/**
 * Full zero-cost client pipeline:
 * 1. Validates size (<= 15 MB), MIME type, and magic-byte header.
 * 2. Decodes and renders to HTML5 `<canvas>` (stripping all EXIF/GPS metadata).
 * 3. Resizes proportionally (`1600px` default, `2400px` for `panorama_360`).
 * 4. Stamps subtle bottom-right `Shraddha Associates` watermark.
 * 5. Encodes to WebP targeting `<= 300 KB` (adaptive quality step-down + JPEG fallback).
 */
export async function processImageForUpload(
  file: File,
  mediaType: ProcessedMediaType = 'photo',
): Promise<ProcessedImageResult> {
  await validateImageFile(file)

  const maxWidth = getMaxWidthForMediaType(mediaType)
  const decoded = await decodeImage(file)

  try {
    const { width, height } = computeResizeDimensions(decoded.width, decoded.height, maxWidth)

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height

    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new ImageProcessingError(
        'CANVAS_UNAVAILABLE',
        'HTML5 Canvas 2D context is unavailable in this browser.',
      )
    }

    ctx.drawImage(decoded.source, 0, 0, width, height)
    drawWatermark(ctx, width, height)

    const { blob, mimeType } = await encodeWithinBudget(canvas, TARGET_MAX_OUTPUT_BYTES)

    return {
      blob,
      fileName: buildOutputFileName(file.name, mimeType),
      mimeType,
      width,
      height,
      originalBytes: file.size,
      processedBytes: blob.size,
    }
  } finally {
    decoded.cleanup()
  }
}
