import type { UnitLayoutPreset } from '@/lib/propertyFormat'

export interface LayoutRoomZone {
  id: string
  label: string
  dimensions: string
  description: string
  color: string
  /** 3D center position [x, z] inside the normalized ~7x5 unit plate */
  center: [number, number]
  /** 3D footprint [width, depth] */
  size: [number, number]
  /** Wall / volume height */
  height: number
}

export interface UnitLayoutDefinition {
  preset: UnitLayoutPreset
  title: string
  subtitle: string
  zones: readonly LayoutRoomZone[]
}

export const UNIT_LAYOUT_DEFINITIONS: Record<UnitLayoutPreset, UnitLayoutDefinition> = {
  '2bhk': {
    preset: '2bhk',
    title: '2BHK Floor Plate Layout',
    subtitle: 'Efficient corner layout with dual bedrooms, dining core, and sunlit balcony',
    zones: [
      {
        id: 'living',
        label: 'Living & Dining',
        dimensions: '18 ft × 11 ft',
        description: 'Open-plan living lounge connecting the foyer directly to the main balcony.',
        color: '#2B4C7E',
        center: [-0.8, 0.4],
        size: [3.2, 2.2],
        height: 0.55,
      },
      {
        id: 'master-bed',
        label: 'Master Bedroom',
        dimensions: '13 ft × 11 ft',
        description: 'Primary bedroom suite with wardrobe niche and attached bathroom access.',
        color: '#D96B27',
        center: [1.9, -0.7],
        size: [2.0, 2.2],
        height: 0.65,
      },
      {
        id: 'bedroom-2',
        label: 'Bedroom 2',
        dimensions: '11 ft × 10 ft',
        description: 'Secondary bedroom overlooking the green setback with natural cross-ventilation.',
        color: '#4A6FA5',
        center: [1.9, 1.4],
        size: [2.0, 1.7],
        height: 0.6,
      },
      {
        id: 'kitchen',
        label: 'Modular Kitchen',
        dimensions: '9 ft × 8 ft',
        description: 'L-shaped kitchen counter positioned beside utility balcony and dining area.',
        color: '#C6A15B',
        center: [-1.4, -1.4],
        size: [2.0, 1.3],
        height: 0.5,
      },
      {
        id: 'balcony',
        label: 'Sit-Out Balcony',
        dimensions: '14 ft × 5 ft',
        description: 'Wide exterior balcony offering open sector views and daylighting.',
        color: '#3B7A75',
        center: [-0.8, 2.0],
        size: [3.2, 0.8],
        height: 0.28,
      },
    ],
  },
  '3bhk': {
    preset: '3bhk',
    title: '3BHK Corner Residence Layout',
    subtitle: 'Spacious family floor plate separating private bedroom suites from social spaces',
    zones: [
      {
        id: 'living',
        label: 'Living & Dining Hall',
        dimensions: '21 ft × 12 ft',
        description: 'Expansive corner lounge ideal for family seating and formal dining.',
        color: '#2B4C7E',
        center: [-1.0, 0.3],
        size: [3.4, 2.3],
        height: 0.55,
      },
      {
        id: 'master-bed',
        label: 'Master Bedroom Suite',
        dimensions: '14 ft × 12 ft',
        description: 'Corner primary suite with walk-in dresser recess and attached balcony.',
        color: '#D96B27',
        center: [1.9, -1.0],
        size: [2.2, 1.9],
        height: 0.68,
      },
      {
        id: 'bedroom-2',
        label: 'Guest / Kids Bedroom',
        dimensions: '12 ft × 11 ft',
        description: 'Quiet middle bedroom with direct corridor access to common bath.',
        color: '#4A6FA5',
        center: [1.9, 1.05],
        size: [2.2, 1.8],
        height: 0.6,
      },
      {
        id: 'bedroom-3',
        label: 'Bedroom 3 / Study',
        dimensions: '11 ft × 10 ft',
        description: 'Flexible third bedroom suitable for a home office or family guest room.',
        color: '#637C9E',
        center: [-1.65, -1.55],
        size: [2.1, 1.3],
        height: 0.58,
      },
      {
        id: 'kitchen',
        label: 'Kitchen & Utility',
        dimensions: '11 ft × 8 ft',
        description: 'Dedicated modular kitchen with adjacent washing and drying utility zone.',
        color: '#C6A15B',
        center: [0.0, -1.55],
        size: [1.2, 1.3],
        height: 0.5,
      },
      {
        id: 'balcony',
        label: 'Panoramic Balcony',
        dimensions: '18 ft × 5 ft',
        description: 'Deep wrap-around balcony connecting living room and bedrooms.',
        color: '#3B7A75',
        center: [-0.2, 2.05],
        size: [4.6, 0.85],
        height: 0.28,
      },
    ],
  },
  '4bhk': {
    preset: '4bhk',
    title: '4BHK Executive Floor Plate',
    subtitle: 'Grand dual-lounge residence with four suites and wrap-around sky deck',
    zones: [
      {
        id: 'living',
        label: 'Grand Living Lounge',
        dimensions: '24 ft × 14 ft',
        description: 'Double-aspect entertaining hall with separate formal dining corner.',
        color: '#2B4C7E',
        center: [-0.6, 0.25],
        size: [3.2, 2.4],
        height: 0.58,
      },
      {
        id: 'master-bed',
        label: 'Master Suite',
        dimensions: '16 ft × 13 ft',
        description: 'Signature primary suite with private balcony and walk-in wardrobe bay.',
        color: '#D96B27',
        center: [2.1, -1.0],
        size: [2.0, 1.9],
        height: 0.72,
      },
      {
        id: 'bedroom-2',
        label: 'Suite 2',
        dimensions: '13 ft × 11 ft',
        description: 'Spacious front-facing bedroom with attached en-suite bathroom.',
        color: '#4A6FA5',
        center: [2.1, 1.05],
        size: [2.0, 1.8],
        height: 0.62,
      },
      {
        id: 'bedroom-3',
        label: 'Suite 3',
        dimensions: '12 ft × 11 ft',
        description: 'Private rear suite overlooking landscaped podium gardens.',
        color: '#637C9E',
        center: [-2.65, -0.95],
        size: [1.5, 1.9],
        height: 0.62,
      },
      {
        id: 'bedroom-4',
        label: 'Suite 4 / Lounge',
        dimensions: '12 ft × 10 ft',
        description: 'Versatile fourth room suited for guests, study, or private media lounge.',
        color: '#526885',
        center: [-2.65, 1.1],
        size: [1.5, 1.8],
        height: 0.58,
      },
      {
        id: 'kitchen',
        label: 'Chef Kitchen',
        dimensions: '13 ft × 9 ft',
        description: 'Island-ready kitchen with service entry and utility yard.',
        color: '#C6A15B',
        center: [-0.3, -1.6],
        size: [2.6, 1.1],
        height: 0.5,
      },
    ],
  },
  commercial_shop: {
    preset: 'commercial_shop',
    title: 'Commercial Suite / Retail Layout',
    subtitle: 'Client-facing reception zone, glass-partitioned cabin, and flexible workfloor',
    zones: [
      {
        id: 'frontage',
        label: 'Reception & Display Frontage',
        dimensions: '22 ft × 10 ft',
        description: 'High-visibility glazed entrance zone for client welcome or retail display.',
        color: '#D96B27',
        center: [0.0, 1.45],
        size: [5.4, 1.3],
        height: 0.6,
      },
      {
        id: 'workfloor',
        label: 'Main Open Workfloor',
        dimensions: '24 ft × 16 ft',
        description: 'Column-free flexible floor plate supporting workstations or showroom fixtures.',
        color: '#2B4C7E',
        center: [-1.0, -0.5],
        size: [3.4, 2.3],
        height: 0.52,
      },
      {
        id: 'director-cabin',
        label: 'Executive / Meeting Cabin',
        dimensions: '12 ft × 11 ft',
        description: 'Enclosed acoustic glass cabin ideal for director seating or board meetings.',
        color: '#C6A15B',
        center: [1.85, -0.25],
        size: [1.85, 1.75],
        height: 0.68,
      },
      {
        id: 'pantry-wash',
        label: 'Pantry & Washroom Core',
        dimensions: '10 ft × 7 ft',
        description: 'Dedicated wet-utility bay positioned cleanly along the rear service wall.',
        color: '#3B7A75',
        center: [1.85, -1.55],
        size: [1.85, 0.75],
        height: 0.48,
      },
    ],
  },
  industrial_plot: {
    preset: 'industrial_plot',
    title: 'Industrial Plot & Shed Layout',
    subtitle: 'Pre-engineered bay, loading dock, administrative block, and wide setback yard',
    zones: [
      {
        id: 'production-bay',
        label: 'Main PEB Shed / Production Bay',
        dimensions: '80 ft × 45 ft',
        description: 'Clear-span steel structure engineered for manufacturing or high-bay racking.',
        color: '#2B4C7E',
        center: [-0.6, -0.4],
        size: [4.2, 2.8],
        height: 0.85,
      },
      {
        id: 'loading-dock',
        label: 'Container Loading Apron',
        dimensions: '45 ft × 24 ft',
        description: 'Heavy-duty concrete turning yard accommodating commercial trucks and forklifts.',
        color: '#D96B27',
        center: [-0.6, 1.7],
        size: [4.2, 1.15],
        height: 0.24,
      },
      {
        id: 'admin-block',
        label: 'Admin & Office Block',
        dimensions: '24 ft × 18 ft',
        description: 'Two-level front office annex for operations, accounts, and visitor reception.',
        color: '#C6A15B',
        center: [2.25, 0.6],
        size: [1.35, 1.9],
        height: 0.72,
      },
      {
        id: 'power-utility',
        label: 'Power & Utility Yard',
        dimensions: '18 ft × 16 ft',
        description: 'Dedicated setback bay for transformer, DG backup, and fire-safety tanks.',
        color: '#3B7A75',
        center: [2.25, -1.15],
        size: [1.35, 1.2],
        height: 0.42,
      },
    ],
  },
}

export function getLayoutDefinition(preset: UnitLayoutPreset): UnitLayoutDefinition {
  return UNIT_LAYOUT_DEFINITIONS[preset]
}
