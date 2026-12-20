import { Building2 } from 'lucide-react'

import { TOWER_ZONES, type TowerZoneId } from '@/features/hero-3d/towerZones'
import { cn } from '@/lib/cn'

interface Hero3DFallbackProps {
  selectedZone: TowerZoneId
  onSelectZone: (zone: TowerZoneId) => void
  reason?: 'loading' | 'unavailable' | 'context-lost'
}

/**
 * Static architectural SVG/CSS cutaway rendered while loading or when WebGL is unavailable/lost.
 */
export function Hero3DFallback({
  selectedZone,
  onSelectZone,
  reason = 'unavailable',
}: Hero3DFallbackProps) {
  const activeZone = TOWER_ZONES.find((z) => z.id === selectedZone) ?? TOWER_ZONES[1]

  return (
    <div
      data-testid="hero-3d-fallback"
      data-fallback-reason={reason}
      className="relative flex h-full min-h-[380px] w-full flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br from-[#0F1E36] via-[#152847] to-[#1E293B] p-6 text-alabaster"
    >
      {/* Architectural blueprint grid background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(248,247,244,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(248,247,244,0.14) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />

      <div className="relative z-10 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-gold">
          <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Architectural Cutaway View</span>
        </span>
        {reason === 'loading' ? (
          <span className="text-xs font-medium text-slate-300">Loading 3D scene…</span>
        ) : (
          <span className="text-xs font-medium text-slate-300">Interactive Blueprint Mode</span>
        )}
      </div>

      {/* Isometric Architectural Cutaway SVG */}
      <div className="relative z-10 my-4 flex flex-1 items-center justify-center">
        <svg
          viewBox="0 0 360 280"
          className="h-auto w-full max-w-[340px] drop-shadow-2xl"
          role="img"
          aria-label={`Architectural tower schematic highlighting ${activeZone?.name ?? 'selected zone'}`}
        >
          {/* Base Plinth */}
          <polygon points="40,242 180,268 320,242 180,218" fill="#0B1628" stroke="#C6A15B" strokeWidth="1.5" />

          {/* Zone 1: Commercial Podium */}
          <g
            onClick={() => {
              onSelectZone('podium')
            }}
            className="cursor-pointer"
          >
            <polygon
              points="76,186 180,210 284,186 284,234 180,258 76,234"
              fill={selectedZone === 'podium' ? '#D96B27' : '#233858'}
              fillOpacity={selectedZone === 'podium' ? '0.92' : '0.88'}
              stroke={selectedZone === 'podium' ? '#F8F7F4' : '#94A3B8'}
              strokeWidth={selectedZone === 'podium' ? '2' : '1'}
            />
            <line x1="180" y1="210" x2="180" y2="258" stroke="#F8F7F4" strokeOpacity="0.45" />
            <text x="180" y="232" textAnchor="middle" fill="#F8F7F4" fontSize="10" fontWeight="600">
              RETAIL PODIUM (G–2)
            </text>
          </g>

          {/* Zone 2: Mid-Rise Residences */}
          <g
            onClick={() => {
              onSelectZone('residences')
            }}
            className="cursor-pointer"
          >
            <polygon
              points="100,98 180,118 260,98 260,188 180,208 100,188"
              fill={selectedZone === 'residences' ? '#C6A15B' : '#1E3252'}
              fillOpacity={selectedZone === 'residences' ? '0.92' : '0.9'}
              stroke={selectedZone === 'residences' ? '#F8F7F4' : '#94A3B8'}
              strokeWidth={selectedZone === 'residences' ? '2' : '1'}
            />
            {/* Floor slab lines */}
            <polyline points="100,120 180,140 260,120" fill="none" stroke="#F8F7F4" strokeOpacity="0.45" />
            <polyline points="100,142 180,162 260,142" fill="none" stroke="#F8F7F4" strokeOpacity="0.45" />
            <polyline points="100,164 180,184 260,164" fill="none" stroke="#F8F7F4" strokeOpacity="0.45" />
            <text
              x="180"
              y="156"
              textAnchor="middle"
              fill={selectedZone === 'residences' ? '#0F1E36' : '#F8F7F4'}
              fontSize="10"
              fontWeight="700"
            >
              2BHK / 3BHK FLATS (3–10)
            </text>
          </g>

          {/* Zone 3: Penthouse Crown */}
          <g
            onClick={() => {
              onSelectZone('penthouse')
            }}
            className="cursor-pointer"
          >
            <polygon
              points="122,42 180,58 238,42 238,96 180,112 122,96"
              fill={selectedZone === 'penthouse' ? '#EE9258' : '#2C4266'}
              fillOpacity={selectedZone === 'penthouse' ? '0.95' : '0.9'}
              stroke={selectedZone === 'penthouse' ? '#F8F7F4' : '#C6A15B'}
              strokeWidth={selectedZone === 'penthouse' ? '2' : '1.2'}
            />
            {/* Rooftop crown */}
            <polygon
              points="122,42 180,26 238,42 180,58"
              fill="#0F1E36"
              stroke="#C6A15B"
              strokeWidth="1.5"
            />
            <text
              x="180"
              y="82"
              textAnchor="middle"
              fill={selectedZone === 'penthouse' ? '#0F1E36' : '#F8F7F4'}
              fontSize="9.5"
              fontWeight="700"
            >
              PENTHOUSE (11–14)
            </text>
          </g>
        </svg>
      </div>

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3 text-xs text-slate-300">
        <span>Active Zone: {activeZone?.name}</span>
        <span className={cn('font-semibold text-gold')}>{activeZone?.floorRange}</span>
      </div>
    </div>
  )
}
