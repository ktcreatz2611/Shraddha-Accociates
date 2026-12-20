export type TowerZoneId = 'podium' | 'residences' | 'penthouse'

export interface TowerZone {
  id: TowerZoneId
  name: string
  shortLabel: string
  floorRange: string
  categoryTag: 'Commercial' | 'Residential' | 'Executive'
  summary: string
  highlights: readonly string[]
  cameraTarget: readonly [number, number, number]
  accentColor: string
}

const PODIUM_ZONE: TowerZone = {
  id: 'podium',
  name: 'Commercial Retail Podium',
  shortLabel: 'Retail Podium',
  floorRange: 'Levels G – 2',
  categoryTag: 'Commercial',
  summary:
    'Double-height corner showrooms, bank/office suites, and landscaped boulevard frontage tailored for Alpha-1 and Greater Noida business corridors.',
  highlights: [
    'Wide glass frontage with high street visibility',
    'Dedicated visitor drop-off & service access',
    'Suitable for Sale, Lease, or Institutional Investment',
  ],
  cameraTarget: [0, 0.7, 0],
  accentColor: '#D96B27',
}

const RESIDENCES_ZONE: TowerZone = {
  id: 'residences',
  name: 'Mid-Rise 2BHK & 3BHK Flats',
  shortLabel: '2BHK / 3BHK Flats',
  floorRange: 'Floors 3 – 10',
  categoryTag: 'Residential',
  summary:
    'Sunlit cross-ventilated apartment floor plates featuring wrap-around copper-railed balconies, Vastu-aligned layouts, and green park views.',
  highlights: [
    'Corner ventilation & recessed shaded balconies',
    'Verified clear-title residential inventory across sectors',
    'Direct partner walkthroughs & transparent documentation',
  ],
  cameraTarget: [0, 2.5, 0],
  accentColor: '#C6A15B',
}

const PENTHOUSE_ZONE: TowerZone = {
  id: 'penthouse',
  name: 'Upper Executive Suites & Penthouse',
  shortLabel: 'Executive Suites',
  floorRange: 'Floors 11 – 14',
  categoryTag: 'Executive',
  summary:
    'Setback sky residences and private terrace decks overlooking Greater Noida expressways with panoramic daylighting and bespoke finishes.',
  highlights: [
    'Setback sky terrace & louvered pergola crown',
    'Low-density upper floor privacy',
    'Tailored advisory for end-users & NRI buyers',
  ],
  cameraTarget: [0, 4.4, 0],
  accentColor: '#EE9258',
}

export const TOWER_ZONES: readonly TowerZone[] = [PODIUM_ZONE, RESIDENCES_ZONE, PENTHOUSE_ZONE]

export function getTowerZoneById(id: TowerZoneId): TowerZone {
  const match = TOWER_ZONES.find((zone) => zone.id === id)
  return match ?? RESIDENCES_ZONE
}
