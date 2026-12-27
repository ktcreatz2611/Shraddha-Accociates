import { z } from 'zod'

export type TransactionType = 'sale' | 'purchase' | 'rent'
export type PropertyCategory = 'residential' | 'commercial' | 'industrial'
export type PropertyStatus = 'draft' | 'available' | 'reserved' | 'sold' | 'rented'
export type MediaType = 'photo' | 'floor_plan' | 'panorama_360'
export type UnitLayoutPreset = '2bhk' | '3bhk' | '4bhk' | 'commercial_shop' | 'industrial_plot'

export interface ThreeDConfig {
  tower_floors: number
  highlighted_floor: number
  unit_layout_preset: UnitLayoutPreset
}

export const transactionTypeSchema = z.enum(['sale', 'purchase', 'rent'])
export const propertyCategorySchema = z.enum(['residential', 'commercial', 'industrial'])
export const propertyStatusSchema = z.enum(['draft', 'available', 'reserved', 'sold', 'rented'])
export const mediaTypeSchema = z.enum(['photo', 'floor_plan', 'panorama_360'])
export const unitLayoutPresetSchema = z.enum([
  '2bhk',
  '3bhk',
  '4bhk',
  'commercial_shop',
  'industrial_plot',
])

export const threeDConfigSchema = z
  .object({
    tower_floors: z
      .number({ invalid_type_error: 'Tower floors must be a number.' })
      .int('Tower floors must be a whole number.')
      .min(1, 'Tower floors must be at least 1.')
      .max(80, 'Tower floors cannot exceed 80.'),
    highlighted_floor: z
      .number({ invalid_type_error: 'Highlighted floor must be a number.' })
      .int('Highlighted floor must be a whole number.')
      .min(0, 'Highlighted floor cannot be negative.')
      .max(80, 'Highlighted floor cannot exceed 80.'),
    unit_layout_preset: unitLayoutPresetSchema,
  })
  .refine((cfg) => cfg.highlighted_floor <= cfg.tower_floors, {
    message: 'Highlighted floor cannot exceed total tower floors.',
    path: ['highlighted_floor'],
  })

export const TRANSACTION_LABELS: Record<TransactionType, string> = {
  sale: 'Sale',
  purchase: 'Purchase',
  rent: 'Rent',
}

export const CATEGORY_LABELS: Record<PropertyCategory, string> = {
  residential: 'Residential',
  commercial: 'Commercial',
  industrial: 'Industrial',
}

export const STATUS_LABELS: Record<PropertyStatus, string> = {
  draft: 'Draft',
  available: 'Available',
  reserved: 'Reserved',
  sold: 'Sold',
  rented: 'Rented',
}

export const MEDIA_TYPE_LABELS: Record<MediaType, string> = {
  photo: 'Photos',
  floor_plan: 'Floor Plans',
  panorama_360: '360° Panoramas',
}

export const UNIT_LAYOUT_PRESET_OPTIONS: readonly {
  value: UnitLayoutPreset
  label: string
}[] = [
  { value: '2bhk', label: '2BHK Floor Plate' },
  { value: '3bhk', label: '3BHK Floor Plate' },
  { value: '4bhk', label: '4BHK Floor Plate' },
  { value: 'commercial_shop', label: 'Commercial Shop / Office' },
  { value: 'industrial_plot', label: 'Industrial Plot / Shed' },
]

/**
 * Formats integer INR amounts using Indian numbering shorthand (`₹85 Lakh`, `₹1.45 Cr`, `₹48,000`).
 */
export function formatInrPrice(priceInr: number, transactionType?: TransactionType): string {
  if (!Number.isFinite(priceInr) || priceInr < 0) return '₹0'

  const suffix = transactionType === 'rent' ? '/mo' : ''
  const rounded = Math.round(priceInr)

  if (rounded >= 10_000_000) {
    const crores = rounded / 10_000_000
    const formatted = crores % 1 === 0 ? crores.toFixed(0) : crores.toFixed(2).replace(/0$/, '')
    return `₹${formatted} Cr${suffix}`
  }

  if (rounded >= 100_000) {
    const lakhs = rounded / 100_000
    const formatted = lakhs % 1 === 0 ? lakhs.toFixed(0) : lakhs.toFixed(2).replace(/\.?0+$/, '')
    return `₹${formatted} Lakh${suffix}`
  }

  return `₹${new Intl.NumberFormat('en-IN').format(rounded)}${suffix}`
}

function defaultPresetForCategory(category: PropertyCategory): UnitLayoutPreset {
  if (category === 'commercial') return 'commercial_shop'
  if (category === 'industrial') return 'industrial_plot'
  return '3bhk'
}

/**
 * Parses `three_d_config` JSONB defensively, supporting both the canonical Step 5 shape
 * (`{ tower_floors, highlighted_floor, unit_layout_preset }`) and legacy Step 3 seed rows
 * (`{ floors, highlightedFloor, unitLayout }`).
 */
export function parseThreeDConfig(
  raw: unknown,
  category: PropertyCategory = 'residential',
): ThreeDConfig {
  const canonical = threeDConfigSchema.safeParse(raw)
  if (canonical.success) {
    return canonical.data
  }

  const fallbackPreset = defaultPresetForCategory(category)
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>
    const rawFloors =
      typeof obj.tower_floors === 'number'
        ? obj.tower_floors
        : typeof obj.floors === 'number'
          ? obj.floors
          : 10
    const towerFloors = Math.min(80, Math.max(1, Math.round(rawFloors)))
    const rawHighlighted =
      typeof obj.highlighted_floor === 'number'
        ? obj.highlighted_floor
        : typeof obj.highlightedFloor === 'number'
          ? obj.highlightedFloor
          : 1
    const highlightedFloor = Math.min(towerFloors, Math.max(0, Math.round(rawHighlighted)))
    const parsedPreset = unitLayoutPresetSchema.safeParse(obj.unit_layout_preset)
    let preset: UnitLayoutPreset = parsedPreset.success ? parsedPreset.data : fallbackPreset

    if (!parsedPreset.success && typeof obj.unitLayout === 'string') {
      const lowered = obj.unitLayout.toLowerCase()
      if (lowered.includes('2bhk')) preset = '2bhk'
      else if (lowered.includes('3bhk')) preset = '3bhk'
      else if (lowered.includes('4bhk')) preset = '4bhk'
      else if (lowered.includes('commercial')) preset = 'commercial_shop'
      else if (lowered.includes('industrial')) preset = 'industrial_plot'
    }

    return {
      tower_floors: towerFloors,
      highlighted_floor: highlightedFloor,
      unit_layout_preset: preset,
    }
  }

  return {
    tower_floors: category === 'industrial' ? 1 : 10,
    highlighted_floor: 1,
    unit_layout_preset: fallbackPreset,
  }
}

export function normalizeEnum<T extends string>(
  schema: z.ZodType<T>,
  value: unknown,
  fallback: T,
): T {
  const parsed = schema.safeParse(value)
  return parsed.success ? parsed.data : fallback
}

export function safePropertyStatus(value: unknown): PropertyStatus {
  return normalizeEnum(propertyStatusSchema, value, 'draft')
}
