import { describe, expect, it, vi } from 'vitest'

import { generatePropertyBrochurePdf, type PdfBrochureProperty } from '@/lib/pdfBrochure'

const SAMPLE_PROPERTY: PdfBrochureProperty = {
  title: 'Alpha-1 Sunlit 3BHK Apartment',
  slug: 'alpha-1-sunlit-3bhk-apartment',
  status: 'available',
  category: 'residential',
  transactionType: 'sale',
  priceInr: 11500000,
  areaSqft: 1680,
  bedrooms: 3,
  bathrooms: 3,
  floorNumber: 6,
  totalFloors: 14,
  facing: 'North-East',
  sectorLocation: 'Alpha-1',
  address: 'Block C, Alpha-1, Greater Noida',
  amenities: ['Covered Parking', 'Power Backup', 'Park Facing'],
  description: 'Spacious corner 3BHK apartment overlooking green belt.',
  coverUrl: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
  liveUrl: 'https://shraddha.example/properties/alpha-1-sunlit-3bhk-apartment',
  partnerName: 'Naresh Kumar',
  partnerPhone: '7838683434',
}

function createFakeJsPdf() {
  const addImage = vi.fn()
  const save = vi.fn()
  const text = vi.fn()

  class FakeJsPDF {
    setFillColor = vi.fn()
    setDrawColor = vi.fn()
    setLineWidth = vi.fn()
    setTextColor = vi.fn()
    setFont = vi.fn()
    setFontSize = vi.fn()
    rect = vi.fn()
    roundedRect = vi.fn()
    line = vi.fn()
    splitTextToSize = (str: string) => [str]
    text = text
    addImage = addImage
    save = save
  }

  return {
    mod: { jsPDF: FakeJsPDF } as unknown as typeof import('jspdf'),
    addImage,
    save,
    text,
  }
}

describe('generatePropertyBrochurePdf', () => {
  it('generates PDF with cover image, QR code, and MSX Tower-2 footer', async () => {
    const fakePdf = createFakeJsPdf()
    const toDataURL = vi.fn().mockResolvedValue('data:image/png;base64,QRDATA')
    const fetchImageDataUrl = vi.fn().mockResolvedValue({
      dataUrl: 'data:image/jpeg;base64,COVERDATA',
      format: 'JPEG' as const,
    })

    const result = await generatePropertyBrochurePdf(SAMPLE_PROPERTY, {
      loadJsPdf: () => Promise.resolve(fakePdf.mod),
      loadQrCode: () => Promise.resolve({ toDataURL } as unknown as typeof import('qrcode')),
      fetchImageDataUrl,
    })

    expect(result.filename).toBe('shraddha-associates-alpha-1-sunlit-3bhk-apartment.pdf')
    expect(result.usedCoverImage).toBe(true)
    expect(result.hasQrCode).toBe(true)
    expect(toDataURL).toHaveBeenCalledWith(SAMPLE_PROPERTY.liveUrl, expect.any(Object))
    expect(fakePdf.addImage).toHaveBeenCalledTimes(2)
    expect(fakePdf.save).toHaveBeenCalledWith(result.filename)

    const allText = fakePdf.text.mock.calls.map((c) => String(c[0])).join(' | ')
    expect(allText).toContain('SHRADDHA ASSOCIATES')
    expect(allText).toContain('Naresh Kumar')
    expect(allText).toContain('MSX Tower-2')
  })

  it('falls back gracefully without throwing when cover image fetch fails (CORS/offline)', async () => {
    const fakePdf = createFakeJsPdf()
    const toDataURL = vi.fn().mockResolvedValue('data:image/png;base64,QRDATA')
    const fetchImageDataUrl = vi.fn().mockResolvedValue(null)

    const result = await generatePropertyBrochurePdf(SAMPLE_PROPERTY, {
      loadJsPdf: () => Promise.resolve(fakePdf.mod),
      loadQrCode: () => Promise.resolve({ toDataURL } as unknown as typeof import('qrcode')),
      fetchImageDataUrl,
    })

    expect(result.usedCoverImage).toBe(false)
    expect(result.hasQrCode).toBe(true)
    // Only the QR code image should be embedded when cover image fails
    expect(fakePdf.addImage).toHaveBeenCalledTimes(1)
    expect(fakePdf.save).toHaveBeenCalledWith(result.filename)
  })
})
