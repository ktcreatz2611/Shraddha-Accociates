import { OFFICE_ADDRESS } from '@/lib/constants'
import type { PropertyCategory, PropertyStatus, TransactionType } from '@/lib/propertyFormat'
import {
  CATEGORY_LABELS,
  formatInrPrice,
  STATUS_LABELS,
  TRANSACTION_LABELS,
} from '@/lib/propertyFormat'

export interface PdfBrochureProperty {
  title: string
  slug: string
  status: PropertyStatus
  category: PropertyCategory
  transactionType: TransactionType
  priceInr: number
  areaSqft: number
  bedrooms: number | null
  bathrooms: number | null
  floorNumber: number | null
  totalFloors: number | null
  facing: string | null
  sectorLocation: string
  address: string
  amenities: string[]
  description: string
  coverUrl: string | null
  liveUrl: string
  partnerName: string
  partnerPhone: string
}

export interface PdfBrochureDeps {
  loadJsPdf?: () => Promise<typeof import('jspdf')>
  loadQrCode?: () => Promise<typeof import('qrcode')>
  fetchImageDataUrl?: (url: string) => Promise<{ dataUrl: string; format: 'JPEG' | 'PNG' | 'WEBP' } | null>
}

const IMAGE_FETCH_TIMEOUT_MS = 4000

function sanitizePdfFilename(slug: string): string {
  const clean = slug
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return `shraddha-associates-${clean || 'property-brochure'}.pdf`
}

/**
 * Fetches a cover image with a bounded timeout and converts it to a base64 data URL.
 * Returns null cleanly if CORS blocks it, network is offline, or the asset is unsupported.
 */
export async function defaultFetchImageDataUrl(
  url: string,
): Promise<{ dataUrl: string; format: 'JPEG' | 'PNG' | 'WEBP' } | null> {
  if (!url || (!url.startsWith('https://') && !url.startsWith('http://'))) {
    return null
  }
  try {
    const response = await fetch(url, {
      mode: 'cors',
      signal: AbortSignal.timeout(IMAGE_FETCH_TIMEOUT_MS),
    })
    if (!response.ok) return null
    const blob = await response.blob()
    const mime = blob.type.toLowerCase()
    const format: 'JPEG' | 'PNG' | 'WEBP' = mime.includes('png')
      ? 'PNG'
      : mime.includes('webp')
        ? 'WEBP'
        : 'JPEG'

    const dataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader()
      reader.onloadend = () => {
        resolve(typeof reader.result === 'string' ? reader.result : null)
      }
      reader.onerror = () => {
        resolve(null)
      }
      reader.readAsDataURL(blob)
    })
    return dataUrl ? { dataUrl, format } : null
  } catch {
    return null
  }
}

/**
 * Generates and downloads a branded A4 PDF property brochure strictly in the browser.
 * `jspdf` and `qrcode` are dynamically imported on demand so neither enters the initial
 * entry chunk or `/properties` bundle.
 */
export async function generatePropertyBrochurePdf(
  property: PdfBrochureProperty,
  deps: PdfBrochureDeps = {},
): Promise<{ filename: string; usedCoverImage: boolean; hasQrCode: boolean }> {
  const loadJsPdf = deps.loadJsPdf ?? (() => import('jspdf'))
  const loadQrCode = deps.loadQrCode ?? (() => import('qrcode'))
  const fetchImageDataUrl = deps.fetchImageDataUrl ?? defaultFetchImageDataUrl

  const [jspdfMod, qrMod, coverAsset] = await Promise.all([
    loadJsPdf(),
    loadQrCode(),
    property.coverUrl ? fetchImageDataUrl(property.coverUrl) : Promise.resolve(null),
  ])

  const JsPdfCtor = jspdfMod.jsPDF
  const doc = new JsPdfCtor({ orientation: 'portrait', unit: 'mm', format: 'a4' })

  const pageWidth = 210
  const pageHeight = 297
  const margin = 16
  const contentWidth = pageWidth - margin * 2

  // Header bar: Deep Architectural Navy (#0F1E36) + Copper accent strip (#D96B27)
  doc.setFillColor(15, 30, 54)
  doc.rect(0, 0, pageWidth, 34, 'F')
  doc.setFillColor(217, 107, 39)
  doc.rect(0, 34, pageWidth, 2.5, 'F')

  doc.setTextColor(248, 247, 244)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.text('SHRADDHA ASSOCIATES', margin, 16)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(203, 213, 225)
  doc.text('Residential  |  Commercial  |  Industrial  —  Greater Noida', margin, 24)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(238, 146, 88)
  doc.text('PROPERTY BROCHURE', pageWidth - margin, 16, { align: 'right' })

  let y = 46

  // Cover image (or clean architectural fallback banner if CORS/offline)
  let usedCoverImage = false
  if (coverAsset) {
    try {
      doc.addImage(coverAsset.dataUrl, coverAsset.format, margin, y, contentWidth, 68, undefined, 'FAST')
      usedCoverImage = true
    } catch {
      usedCoverImage = false
    }
  }

  if (!usedCoverImage) {
    doc.setFillColor(241, 245, 249)
    doc.roundedRect(margin, y, contentWidth, 36, 3, 3, 'F')
    doc.setDrawColor(217, 107, 39)
    doc.setLineWidth(0.5)
    doc.line(margin + 6, y + 25, pageWidth - margin - 6, y + 25)
    doc.setTextColor(15, 30, 54)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text(property.sectorLocation.toUpperCase(), margin + 6, y + 15)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(71, 85, 105)
    doc.text('Scan the QR code below to explore photos, 3D layout & live availability.', margin + 6, y + 22)
    y += 44
  } else {
    y += 76
  }

  // Status / Category / Transaction Pill Text
  doc.setTextColor(184, 79, 20)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  const badgesLine = `${STATUS_LABELS[property.status].toUpperCase()}   •   ${CATEGORY_LABELS[property.category].toUpperCase()}   •   ${TRANSACTION_LABELS[property.transactionType].toUpperCase()}`
  doc.text(badgesLine, margin, y)
  y += 8

  // Title & Price
  doc.setTextColor(15, 30, 54)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  const titleLines = doc.splitTextToSize(property.title, contentWidth) as string[]
  doc.text(titleLines, margin, y)
  y += titleLines.length * 7 + 2

  doc.setTextColor(217, 107, 39)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  // Standard Helvetica lacks ₹ glyph; format cleanly with INR prefix fallback for crisp rendering.
  const priceText = formatInrPrice(property.priceInr, property.transactionType).replace(/₹/g, 'INR ')
  doc.text(priceText, margin, y)
  y += 7

  doc.setTextColor(71, 85, 105)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  const addressLines = doc.splitTextToSize(property.address, contentWidth) as string[]
  doc.text(addressLines, margin, y)
  y += addressLines.length * 5 + 6

  // Key Specifications Grid (2x3)
  doc.setFillColor(248, 247, 244)
  doc.setDrawColor(203, 213, 225)
  doc.roundedRect(margin, y, contentWidth, 30, 2, 2, 'FD')

  const specs: readonly { label: string; value: string }[] = [
    {
      label: 'Area',
      value: `${new Intl.NumberFormat('en-IN').format(Math.round(property.areaSqft))} sq.ft`,
    },
    {
      label: 'Configuration',
      value:
        property.bedrooms !== null && property.bedrooms > 0
          ? `${String(property.bedrooms)} BHK`
          : CATEGORY_LABELS[property.category],
    },
    {
      label: 'Bathrooms',
      value:
        property.bathrooms !== null && property.bathrooms > 0 ? String(property.bathrooms) : '—',
    },
    {
      label: 'Floor',
      value:
        property.floorNumber !== null
          ? property.totalFloors
            ? `${String(property.floorNumber)} of ${String(property.totalFloors)}`
            : property.floorNumber === 0
              ? 'Ground Floor'
              : `Floor ${String(property.floorNumber)}`
          : '—',
    },
    { label: 'Facing', value: property.facing ?? '—' },
    { label: 'Sector', value: property.sectorLocation },
  ]

  const colW = contentWidth / 3
  specs.forEach((spec, idx) => {
    const col = idx % 3
    const row = Math.floor(idx / 3)
    const sx = margin + 5 + col * colW
    const sy = y + 9 + row * 13
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(100, 116, 139)
    doc.text(spec.label.toUpperCase(), sx, sy)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(15, 30, 54)
    doc.text(spec.value, sx, sy + 5)
  })
  y += 38

  // Description
  if (property.description.trim().length > 0) {
    doc.setTextColor(15, 30, 54)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text('Overview', margin, y)
    y += 5.5
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    doc.setTextColor(51, 65, 85)
    const maxDescLines = usedCoverImage ? 5 : 8
    const descLines = (doc.splitTextToSize(property.description.trim(), contentWidth) as string[]).slice(
      0,
      maxDescLines,
    )
    doc.text(descLines, margin, y)
    y += descLines.length * 4.8 + 6
  }

  // Amenities
  if (property.amenities.length > 0) {
    doc.setTextColor(15, 30, 54)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text('Highlights & Amenities', margin, y)
    y += 5.5
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(51, 65, 85)
    const amenityText = property.amenities.slice(0, 12).join('   •   ')
    const amenityLines = doc.splitTextToSize(amenityText, contentWidth) as string[]
    doc.text(amenityLines, margin, y)
    y += amenityLines.length * 4.8 + 6
  }

  // Bottom Partner Contact & QR Card
  const cardY = Math.min(Math.max(y + 4, 214), pageHeight - 66)
  doc.setFillColor(15, 30, 54)
  doc.roundedRect(margin, cardY, contentWidth, 38, 3, 3, 'F')

  doc.setTextColor(238, 146, 88)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.text('ASSIGNED PARTNER & SITE VISITS', margin + 6, cardY + 9)

  doc.setTextColor(248, 247, 244)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text(property.partnerName, margin + 6, cardY + 18)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10.5)
  doc.text(`Call / WhatsApp: +91 ${property.partnerPhone}`, margin + 6, cardY + 25)

  doc.setFontSize(8)
  doc.setTextColor(203, 213, 225)
  const urlLines = (doc.splitTextToSize(property.liveUrl, contentWidth - 48) as string[]).slice(0, 2)
  doc.text(urlLines, margin + 6, cardY + 32)

  // Crisp QR code linking back to the live property URL
  let hasQrCode = false
  try {
    const qrDataUrl = await qrMod.toDataURL(property.liveUrl, {
      margin: 1,
      width: 240,
      color: { dark: '#0F1E36', light: '#FFFFFF' },
    })
    doc.setFillColor(255, 255, 255)
    doc.roundedRect(pageWidth - margin - 34, cardY + 4, 30, 30, 2, 2, 'F')
    doc.addImage(qrDataUrl, 'PNG', pageWidth - margin - 32.5, cardY + 5.5, 27, 27)
    hasQrCode = true
  } catch {
    hasQrCode = false
  }

  // Office footer
  doc.setDrawColor(217, 107, 39)
  doc.setLineWidth(0.4)
  doc.line(margin, pageHeight - 20, pageWidth - margin, pageHeight - 20)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.setTextColor(15, 30, 54)
  doc.text('Shraddha Associates', margin, pageHeight - 14)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(71, 85, 105)
  doc.text(OFFICE_ADDRESS, margin, pageHeight - 9.5)

  const filename = sanitizePdfFilename(property.slug)
  doc.save(filename)

  return { filename, usedCoverImage, hasQrCode }
}
