import { CheckCircle2, Layers, RotateCcw } from 'lucide-react'
import { Component, type ErrorInfo, lazy, type ReactNode, Suspense, useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Hero3DFallback } from '@/features/hero-3d/Hero3DFallback'
import { getTowerZoneById, TOWER_ZONES, type TowerZoneId } from '@/features/hero-3d/towerZones'
import { usePrefersReducedMotion } from '@/features/hero-3d/usePrefersReducedMotion'
import { isWebGLAvailable } from '@/features/hero-3d/webglSupport'
import { cn } from '@/lib/cn'
import { logError } from '@/lib/logger'

const LazyTowerCanvas = lazy(() => import('@/features/hero-3d/TowerCanvas'))

interface CanvasBoundaryProps {
  children: ReactNode
  onErrorFallback: () => void
  fallback: ReactNode
}

interface CanvasBoundaryState {
  hasError: boolean
}

class CanvasErrorBoundary extends Component<CanvasBoundaryProps, CanvasBoundaryState> {
  override state: CanvasBoundaryState = { hasError: false }

  static getDerivedStateFromError(): CanvasBoundaryState {
    return { hasError: true }
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    const stack = info.componentStack ? ` (${info.componentStack.trim()})` : ''
    logError(error, `Hero3DCanvas${stack}`)
    this.props.onErrorFallback()
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return this.props.fallback
    }
    return this.props.children
  }
}

/**
 * Interactive lazy-loaded 3D architectural tower explorer with keyboard zone controls and WebGL fallback.
 */
export function Hero3D() {
  const [selectedZoneId, setSelectedZoneId] = useState<TowerZoneId>('residences')
  const [resetSignal, setResetSignal] = useState(0)
  const [contextLost, setContextLost] = useState(false)

  const reducedMotion = usePrefersReducedMotion()
  const webglReady = useMemo(() => isWebGLAvailable(), [])
  const activeZone = getTowerZoneById(selectedZoneId)

  const showFallback = !webglReady || contextLost

  return (
    <section
      aria-label="Interactive 3D architectural tower explorer"
      data-testid="hero-3d-stage"
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      className="grid gap-5 rounded-3xl border border-border-subtle bg-surface p-4 shadow-[var(--shadow-elevated)] sm:p-6 lg:grid-cols-12"
    >
      {/* 3D Canvas / Static WebGL Fallback Viewport */}
      <div className="relative min-h-[380px] overflow-hidden rounded-2xl border border-border-subtle bg-navy lg:col-span-7 lg:min-h-[450px]">
        {showFallback ? (
          <Hero3DFallback
            selectedZone={selectedZoneId}
            onSelectZone={setSelectedZoneId}
            reason={contextLost ? 'context-lost' : 'unavailable'}
          />
        ) : (
          <CanvasErrorBoundary
            onErrorFallback={() => {
              setContextLost(true)
            }}
            fallback={
              <Hero3DFallback
                selectedZone={selectedZoneId}
                onSelectZone={setSelectedZoneId}
                reason="unavailable"
              />
            }
          >
            <Suspense
              fallback={
                <Hero3DFallback
                  selectedZone={selectedZoneId}
                  onSelectZone={setSelectedZoneId}
                  reason="loading"
                />
              }
            >
              <LazyTowerCanvas
                selectedZone={selectedZoneId}
                onSelectZone={setSelectedZoneId}
                reducedMotion={reducedMotion}
                resetSignal={resetSignal}
                onContextLoss={() => {
                  setContextLost(true)
                }}
              />
            </Suspense>
          </CanvasErrorBoundary>
        )}

        {/* Overlay Controls */}
        <div className="pointer-events-none absolute right-3 bottom-3 left-3 flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-lg bg-navy/85 px-3 py-1.5 text-xs font-medium text-alabaster backdrop-blur-xs">
            {showFallback
              ? 'Click a tower band or use floor controls'
              : reducedMotion
                ? 'Reduced motion active • Drag to orbit'
                : 'Drag to orbit • Click a tower zone'}
          </span>

          {!showFallback ? (
            <Button
              variant="outline"
              size="md"
              onClick={() => {
                setResetSignal((n) => n + 1)
                setSelectedZoneId('residences')
              }}
              className="pointer-events-auto border-white/25 bg-navy/90 text-alabaster hover:bg-slate-brand hover:text-alabaster"
              data-testid="reset-3d-view"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reset View</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Accessible Keyboard Floor Selector & Live Zone Info Panel */}
      <div className="flex flex-col justify-between gap-5 lg:col-span-5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-accent-text uppercase">
              <Layers className="h-4 w-4" aria-hidden="true" />
              <span>Tower Zone Inspector</span>
            </span>
            <Badge variant="gold">{activeZone.floorRange}</Badge>
          </div>

          {/* Keyboard-navigable floor selector mirroring 3D zones */}
          <div
            role="group"
            aria-label="Select tower zone"
            className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-1"
          >
            {TOWER_ZONES.map((zone) => {
              const selected = zone.id === selectedZoneId
              return (
                <button
                  key={zone.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setSelectedZoneId(zone.id)
                  }}
                  data-testid={`zone-btn-${zone.id}`}
                  className={cn(
                    'flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-left transition-colors cursor-pointer',
                    selected
                      ? 'border-copper bg-[var(--accent-tint)] text-ink'
                      : 'border-border-subtle bg-muted/60 text-ink-secondary hover:border-border-strong hover:bg-muted hover:text-ink',
                  )}
                >
                  <span className="text-sm font-semibold">{zone.shortLabel}</span>
                  <span className="text-xs font-medium text-ink-secondary">{zone.floorRange}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Live Region Zone Details */}
        <div
          aria-live="polite"
          data-testid="zone-info-panel"
          className="rounded-2xl border border-border-subtle bg-muted/50 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-semibold text-ink">{activeZone.name}</h2>
            <div className="flex items-center gap-2">
              <Badge variant="gold">{activeZone.floorRange}</Badge>
              <Badge variant="accent">{activeZone.categoryTag}</Badge>
            </div>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-ink-secondary">{activeZone.summary}</p>
          <ul className="mt-4 space-y-2">
            {activeZone.highlights.map((item) => (
              <li key={item} className="flex items-start gap-2 text-xs font-medium text-ink">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent-text"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
