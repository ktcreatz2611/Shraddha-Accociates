import { Box, Layers } from 'lucide-react'

import type { LayoutRoomZone } from '@/features/property-3d/layoutPresets'
import type { ThreeDConfig } from '@/lib/propertyFormat'

export type ViewerMode = 'tower' | 'layout'

interface Property3DFallbackProps {
  mode: ViewerMode
  config: ThreeDConfig
  zones: readonly LayoutRoomZone[]
  selectedZoneId: string
  onSelectZone: (zoneId: string) => void
  reason: 'loading' | 'unavailable' | 'context-lost'
}

/**
 * Accessible static architectural fallback rendered when WebGL is unavailable, lost, or loading.
 */
export function Property3DFallback({
  mode,
  config,
  zones,
  selectedZoneId,
  onSelectZone,
  reason,
}: Property3DFallbackProps) {
  const statusLabel =
    reason === 'loading'
      ? 'Loading interactive 3D preview…'
      : reason === 'context-lost'
        ? 'Interactive WebGL context paused — showing architectural diagram.'
        : 'Interactive schematic preview (WebGL unavailable on this device).'

  const visibleFloors = Math.min(config.tower_floors, 12)
  const highlightedDisplayIndex = Math.min(
    visibleFloors,
    Math.max(1, Math.round((config.highlighted_floor / Math.max(1, config.tower_floors)) * visibleFloors)),
  )

  return (
    <div
      data-testid="property-3d-fallback"
      data-fallback-reason={reason}
      className="flex h-full min-h-[340px] w-full flex-col items-center justify-center bg-gradient-to-br from-navy via-[#172B4A] to-[#0B1729] p-6 text-alabaster"
    >
      <div className="mb-4 flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-slate-200">
        {mode === 'tower' ? (
          <Layers className="h-3.5 w-3.5 text-[#EE9258]" aria-hidden="true" />
        ) : (
          <Box className="h-3.5 w-3.5 text-[#EE9258]" aria-hidden="true" />
        )}
        <span>{statusLabel}</span>
      </div>

      {mode === 'tower' ? (
        <div
          aria-label={`Tower schematic showing floor ${String(config.highlighted_floor)} of ${String(config.tower_floors)}`}
          className="flex w-full max-w-[260px] flex-col-reverse gap-1.5"
        >
          {Array.from({ length: visibleFloors }, (_, idx) => {
            const levelNum = idx + 1
            const isHighlighted = levelNum === highlightedDisplayIndex
            return (
              <div
                key={levelNum}
                className={`flex h-5 items-center justify-between rounded-sm border px-2.5 text-[10px] font-semibold transition-colors ${
                  isHighlighted
                    ? 'border-[#EE9258] bg-[#A8460F] text-white shadow-sm'
                    : 'border-white/15 bg-white/10 text-slate-300'
                }`}
              >
                <span>{isHighlighted ? `Floor ${String(config.highlighted_floor)}` : `Band ${String(levelNum)}`}</span>
                {isHighlighted ? <span>Highlighted</span> : null}
              </div>
            )
          })}
          <div className="mt-1 text-center text-xs text-slate-300">
            Total Floors: {config.tower_floors}
          </div>
        </div>
      ) : (
        <div className="w-full max-w-md">
          <svg
            viewBox="-4 -3 8 6"
            role="img"
            aria-label="Interactive floor-plate schematic"
            className="h-auto w-full rounded-xl border border-white/15 bg-[#0F1E36] p-2"
          >
            {zones.map((zone) => {
              const x = zone.center[0] - zone.size[0] / 2
              const y = zone.center[1] - zone.size[1] / 2
              const selected = zone.id === selectedZoneId
              return (
                <g
                  key={zone.id}
                  onClick={() => {
                    onSelectZone(zone.id)
                  }}
                  className="cursor-pointer"
                >
                  <rect
                    x={x}
                    y={y}
                    width={zone.size[0]}
                    height={zone.size[1]}
                    rx={0.12}
                    fill={zone.color}
                    fillOpacity={selected ? 0.95 : 0.6}
                    stroke={selected ? '#F8F7F4' : '#94A3B8'}
                    strokeWidth={selected ? 0.1 : 0.04}
                  />
                  <text
                    x={zone.center[0]}
                    y={zone.center[1]}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="#F8F7F4"
                    fontSize={0.28}
                    fontWeight={selected ? 700 : 500}
                  >
                    {zone.label.split(' ')[0]}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>
      )}
    </div>
  )
}
