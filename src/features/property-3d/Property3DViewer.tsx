import { Box, Building2, Layers, RotateCcw } from 'lucide-react'
import { Component, type ErrorInfo, lazy, type ReactNode, Suspense, useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { getLayoutDefinition } from '@/features/property-3d/layoutPresets'
import { Property3DFallback, type ViewerMode } from '@/features/property-3d/Property3DFallback'
import { cn } from '@/lib/cn'
import { logError } from '@/lib/logger'
import type { ThreeDConfig } from '@/lib/propertyFormat'
import { usePrefersReducedMotion } from '@/lib/usePrefersReducedMotion'
import { isWebGLAvailable } from '@/lib/webglSupport'

const LazyProperty3DCanvas = lazy(() => import('@/features/property-3d/Property3DCanvas'))

interface BoundaryProps {
  children: ReactNode
  onErrorFallback: () => void
  fallback: ReactNode
}

class ViewerErrorBoundary extends Component<BoundaryProps, { hasError: boolean }> {
  override state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    const stack = info.componentStack ? ` (${info.componentStack.trim()})` : ''
    logError(error, `Property3DViewer${stack}`)
    this.props.onErrorFallback()
  }

  override render() {
    if (this.state.hasError) return this.props.fallback
    return this.props.children
  }
}

interface Property3DViewerProps {
  config: ThreeDConfig
  propertyTitle: string
  floorNumber?: number | null
}

/**
 * Interactive lazy-loaded 3D Tower Stack & Floor-Plate Layout viewer with keyboard controls,
 * reduced-motion handling, and graceful WebGL fallback.
 */
export function Property3DViewer({ config, propertyTitle, floorNumber }: Property3DViewerProps) {
  const layout = useMemo(() => getLayoutDefinition(config.unit_layout_preset), [config.unit_layout_preset])
  const [mode, setMode] = useState<ViewerMode>('tower')
  const [selectedZoneId, setSelectedZoneId] = useState<string>(layout.zones[0]?.id ?? 'living')
  const [resetSignal, setResetSignal] = useState(0)
  const [contextLost, setContextLost] = useState(false)

  const reducedMotion = usePrefersReducedMotion()
  const webglReady = useMemo(() => isWebGLAvailable(), [])
  const showFallback = !webglReady || contextLost

  const activeZone =
    layout.zones.find((z) => z.id === selectedZoneId) ?? layout.zones[0]

  const fallbackNode = (
    <Property3DFallback
      mode={mode}
      config={config}
      zones={layout.zones}
      selectedZoneId={activeZone?.id ?? ''}
      onSelectZone={setSelectedZoneId}
      reason={contextLost ? 'context-lost' : 'unavailable'}
    />
  )

  return (
    <Card
      data-testid="property-3d-viewer"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      data-viewer-mode={mode}
    >
      <CardHeader className="gap-4 border-b border-border-subtle pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-accent-text uppercase">
              <Building2 className="h-4 w-4" aria-hidden="true" />
              <span>Interactive 3D Explorer</span>
            </span>
            <CardTitle className="mt-1">Tower Stack &amp; Floor-Plate Preview</CardTitle>
          </div>
          <Badge variant="gold">
            Floor {config.highlighted_floor} of {config.tower_floors}
          </Badge>
        </div>

        <div
          role="group"
          aria-label="3D viewer mode"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            aria-pressed={mode === 'tower'}
            data-testid="mode-btn-tower"
            onClick={() => {
              setMode('tower')
            }}
            className={cn(
              'inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors',
              mode === 'tower'
                ? 'border-copper bg-[var(--accent-tint)] text-ink'
                : 'border-border-subtle bg-muted/60 text-ink-secondary hover:bg-muted hover:text-ink',
            )}
          >
            <Layers className="h-4 w-4" aria-hidden="true" />
            <span>Tower Stack View</span>
          </button>

          <button
            type="button"
            aria-pressed={mode === 'layout'}
            data-testid="mode-btn-layout"
            onClick={() => {
              setMode('layout')
            }}
            className={cn(
              'inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors',
              mode === 'layout'
                ? 'border-copper bg-[var(--accent-tint)] text-ink'
                : 'border-border-subtle bg-muted/60 text-ink-secondary hover:bg-muted hover:text-ink',
            )}
          >
            <Box className="h-4 w-4" aria-hidden="true" />
            <span>Floor-Plate Layout</span>
          </button>
        </div>
      </CardHeader>

      <CardContent className="grid gap-6 pt-6 lg:grid-cols-12">
        {/* 3D Viewport / Fallback */}
        <div className="relative min-h-[340px] overflow-hidden rounded-2xl border border-border-subtle bg-navy lg:col-span-7 lg:min-h-[400px]">
          {showFallback ? (
            fallbackNode
          ) : (
            <ViewerErrorBoundary
              onErrorFallback={() => {
                setContextLost(true)
              }}
              fallback={fallbackNode}
            >
              <Suspense
                fallback={
                  <Property3DFallback
                    mode={mode}
                    config={config}
                    zones={layout.zones}
                    selectedZoneId={activeZone?.id ?? ''}
                    onSelectZone={setSelectedZoneId}
                    reason="loading"
                  />
                }
              >
                <LazyProperty3DCanvas
                  mode={mode}
                  config={config}
                  zones={layout.zones}
                  selectedZoneId={activeZone?.id ?? ''}
                  onSelectZone={setSelectedZoneId}
                  reducedMotion={reducedMotion}
                  resetSignal={resetSignal}
                  onContextLoss={() => {
                    setContextLost(true)
                  }}
                />
              </Suspense>
            </ViewerErrorBoundary>
          )}

          <div className="pointer-events-none absolute right-3 bottom-3 left-3 flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-lg bg-navy/85 px-3 py-1.5 text-xs font-medium text-alabaster backdrop-blur-xs">
              {showFallback
                ? 'Interactive architectural schematic'
                : reducedMotion
                  ? 'Reduced motion active • Drag to orbit'
                  : 'Drag to orbit • Scroll to zoom'}
            </span>
            {!showFallback ? (
              <Button
                variant="outline"
                size="md"
                onClick={() => {
                  setResetSignal((n) => n + 1)
                }}
                className="pointer-events-auto border-white/25 bg-navy/90 text-alabaster hover:bg-slate-brand hover:text-alabaster"
                data-testid="property-3d-reset"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Reset View</span>
              </Button>
            ) : null}
          </div>
        </div>

        {/* Accessible Side Summary & Keyboard Room Controls */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-5">
          {mode === 'tower' ? (
            <div
              aria-live="polite"
              data-testid="tower-info-summary"
              className="flex h-full flex-col justify-between rounded-2xl border border-border-subtle bg-muted/50 p-5"
            >
              <div>
                <h3 className="font-display text-lg font-semibold text-ink">{propertyTitle}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  Procedural building preview highlighting unit elevation{' '}
                  <strong className="font-semibold text-ink">
                    Floor {config.highlighted_floor}
                  </strong>{' '}
                  within a{' '}
                  <strong className="font-semibold text-ink">
                    {config.tower_floors}-floor
                  </strong>{' '}
                  structure.
                </p>

                <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl border border-border-subtle bg-surface p-3">
                    <dt className="text-xs text-ink-secondary">Highlighted Level</dt>
                    <dd className="mt-0.5 font-display text-lg font-bold text-accent-text">
                      {config.highlighted_floor === 0 ? 'Ground' : `Floor ${String(config.highlighted_floor)}`}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-border-subtle bg-surface p-3">
                    <dt className="text-xs text-ink-secondary">Tower Height</dt>
                    <dd className="mt-0.5 font-display text-lg font-bold text-ink">
                      {config.tower_floors} {config.tower_floors === 1 ? 'Floor' : 'Floors'}
                    </dd>
                  </div>
                  <div className="col-span-2 rounded-xl border border-border-subtle bg-surface p-3">
                    <dt className="text-xs text-ink-secondary">Layout Preset</dt>
                    <dd className="mt-0.5 font-semibold text-ink">
                      {layout.title}
                      {floorNumber !== null && floorNumber !== undefined ? (
                        <span className="mt-0.5 block text-xs font-normal text-ink-secondary">
                          Listed Floor Number: {floorNumber === 0 ? 'Ground' : floorNumber}
                        </span>
                      ) : null}
                    </dd>
                  </div>
                </dl>
              </div>

              <Button
                variant="outline"
                className="mt-5 w-full"
                onClick={() => {
                  setMode('layout')
                }}
              >
                <Box className="h-4 w-4" aria-hidden="true" />
                <span>Inspect Floor-Plate Layout</span>
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-ink">{layout.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{layout.subtitle}</p>
              </div>

              <div
                role="group"
                aria-label="Select room or zone"
                className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1"
              >
                {layout.zones.map((zone) => {
                  const selected = zone.id === activeZone?.id
                  return (
                    <button
                      key={zone.id}
                      type="button"
                      aria-pressed={selected}
                      data-testid={`layout-zone-${zone.id}`}
                      onClick={() => {
                        setSelectedZoneId(zone.id)
                      }}
                      className={cn(
                        'flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-left transition-colors',
                        selected
                          ? 'border-copper bg-[var(--accent-tint)] text-ink'
                          : 'border-border-subtle bg-muted/60 text-ink-secondary hover:border-border-strong hover:bg-muted hover:text-ink',
                      )}
                    >
                      <span className="flex items-center gap-2 text-sm font-semibold">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full border border-white/40"
                          style={{ backgroundColor: zone.color }}
                          aria-hidden="true"
                        />
                        {zone.label}
                      </span>
                      <span className="text-xs font-medium text-ink-secondary">
                        {zone.dimensions}
                      </span>
                    </button>
                  )
                })}
              </div>

              {activeZone ? (
                <div
                  aria-live="polite"
                  data-testid="layout-zone-detail"
                  className="rounded-2xl border border-border-subtle bg-muted/50 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-display text-base font-semibold text-ink">
                      {activeZone.label}
                    </p>
                    <Badge variant="outline">{activeZone.dimensions}</Badge>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                    {activeZone.description}
                  </p>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
