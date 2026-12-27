import { describe, expect, it } from 'vitest'

import {
  createCloudinaryUploadResponseSchema,
  formatInrPrice,
  parseThreeDConfig,
  propertyFormSchema,
  slugifyTitle,
  threeDConfigSchema,
} from '@/features/admin-properties/schemas'

describe('admin-properties schemas and helpers', () => {
  it('normalizes titles into lowercase kebab-case slugs', () => {
    expect(slugifyTitle('Sunlit 3BHK Corner Residence — Alpha-1!')).toBe(
      'sunlit-3bhk-corner-residence-alpha-1',
    )
    expect(slugifyTitle('  MSX Tower-2   Office / Suite  ')).toBe('msx-tower-2-office-suite')
  })

  it('formats INR prices using Indian lakh/crore shorthand', () => {
    expect(formatInrPrice(8_500_000)).toBe('₹85 Lakh')
    expect(formatInrPrice(14_500_000)).toBe('₹1.45 Cr')
    expect(formatInrPrice(20_000_000)).toBe('₹2 Cr')
    expect(formatInrPrice(48_000, 'rent')).toBe('₹48,000/mo')
    expect(formatInrPrice(11_525_000)).toBe('₹1.15 Cr')
  })

  it('validates three_d_config bounds strictly', () => {
    expect(
      threeDConfigSchema.safeParse({
        tower_floors: 14,
        highlighted_floor: 6,
        unit_layout_preset: '3bhk',
      }).success,
    ).toBe(true)

    const exceedsTower = threeDConfigSchema.safeParse({
      tower_floors: 10,
      highlighted_floor: 12,
      unit_layout_preset: '3bhk',
    })
    expect(exceedsTower.success).toBe(false)

    const invalidFloors = threeDConfigSchema.safeParse({
      tower_floors: 0,
      highlighted_floor: 0,
      unit_layout_preset: '2bhk',
    })
    expect(invalidFloors.success).toBe(false)
  })

  it('parses legacy Step 3 seed three_d_config shapes gracefully', () => {
    expect(
      parseThreeDConfig(
        {
          tower: 'Alpha Residency',
          floors: 14,
          highlightedFloor: 6,
          unitLayout: '3BHK-Corner',
          accentColor: '#D96B27',
        },
        'residential',
      ),
    ).toEqual({
      tower_floors: 14,
      highlighted_floor: 6,
      unit_layout_preset: '3bhk',
    })

    expect(parseThreeDConfig({}, 'industrial')).toEqual({
      tower_floors: 10,
      highlighted_floor: 1,
      unit_layout_preset: 'industrial_plot',
    })
  })

  it('validates full property form payload and rejects bad slug/price/area', () => {
    const valid = propertyFormSchema.safeParse({
      title: 'Corner 3BHK Flat — Alpha-1',
      slug: 'corner-3bhk-flat-alpha-1',
      transaction_type: 'sale',
      category: 'residential',
      status: 'available',
      price_inr: 11_500_000,
      area_sqft: 1680,
      bedrooms: 3,
      bathrooms: 3,
      floor_number: 6,
      total_floors: 14,
      facing: 'North-East',
      sector_location: 'Alpha-1',
      address: 'Block C, Alpha-1, Greater Noida',
      amenities: ['Park Facing', 'Lift Access'],
      description: 'Spacious corner flat with natural light.',
      three_d_config: {
        tower_floors: 14,
        highlighted_floor: 6,
        unit_layout_preset: '3bhk',
      },
      assigned_partner_id: '22222222-2222-4222-8222-222222222202',
    })
    expect(valid.success).toBe(true)

    const invalid = propertyFormSchema.safeParse({
      ...(valid.success ? valid.data : {}),
      slug: 'Bad Slug!!',
      area_sqft: 0,
      price_inr: -100,
    })
    expect(invalid.success).toBe(false)
  })

  it('validates Cloudinary upload response prefix and host strictly', () => {
    const propertyId = '33333333-3333-4333-8333-333333333301'
    const schema = createCloudinaryUploadResponseSchema(propertyId)

    expect(
      schema.safeParse({
        public_id: `shraddha-associates/${propertyId}/living-room`,
        secure_url: `https://res.cloudinary.com/demo/image/upload/v1/shraddha-associates/${propertyId}/living-room.webp`,
      }).success,
    ).toBe(true)

    expect(
      schema.safeParse({
        public_id: 'wrong-folder/other/file',
        secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/file.webp',
      }).success,
    ).toBe(false)

    expect(
      schema.safeParse({
        public_id: `shraddha-associates/${propertyId}/living-room`,
        secure_url: 'https://evil.example.com/fake.webp',
      }).success,
    ).toBe(false)
  })
})
