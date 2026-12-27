import { Compass } from 'lucide-react'
import { Component, type ErrorInfo, lazy, type ReactNode, Suspense, useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { getResponsiveCloudinaryUrl } from '@/lib/cloudinaryUrl'
import { cn } from '@/lib/cn'
import { logError } from '@/lib/logger'
import { usePrefersReducedMotion } from '@/lib/usePrefersReducedMotion'
import { isWebGLAvailable } from '@/lib/webglSupport'

const LazyPanorama360Canvas = lazy(() => import('@/features/property-3d/Panorama360Canvas'))

export interface PanoramaItem {
  id: string
  secure_url: string
  caption: string | null
}

class PanoramaBoundary extends Component<
  { children: ReactNode; fallback: ReactNode; onErrorFallback: () => void },
  { hasError: boolean }
> {
  override state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    const stack = info.componentStack ? ` (${info.componentStack.trim()})` : ''
    logError(error, `Panorama360Viewer${stack}`)
    this.props.onErrorFallback()
  }

  override render() {
    if (this.state.hasError) return this.props.fallback
    return this.props.children
  }
}

interface Panorama360ViewerProps {
  panoramas: readonly PanoramaItem[]
  propertyTitle: string
}

/**
 * Lazy-loaded interactive 360° equirectangular viewer with static image fallback.
 */
export function Panorama360Viewer({ panoramas, propertyTitle }: Panorama360ViewerProps) {
  const [selectedIdx, setSelectedIdx] = useState(0)
  const [fallbackActive, setFallbackActive] = useState(false)

  const reducedMotion = usePrefersReducedMotion()
  const webglReady = useMemo(() => isWebGLAvailable(), [])

  const activePanorama = panoramas[selectedIdx] ?? panoramas[0]
  if (!activePanorama) return null

  const optimizedUrl =
    getResponsiveCloudinaryUrl(activePanorama.secure_url, 1600) ?? activePanorama.secure_url

  const showStaticFallback = !webglReady || fallbackActive

  const staticFallback = (
    <div
      data-testid="panorama-static-fallback"
      className="relative flex aspect-[16/9] w-full flex-col items-center justify-center overflow-hidden bg-navy"
    >
      <img
        src={optimizedUrl}
        alt={activePanorama.caption ?? `${propertyTitle} 360-degree panorama`}
        loading="lazy"
        className="h-full w-full object-cover opacity-90"
      />
      <div className="pointer-events-none absolute right-3 bottom-3 left-3 flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-lg bg-navy/85 px-3 py-1.5 text-xs font-medium text-alabaster backdrop-blur-xs">
          Static panorama view (interactive WebGL unavailable or texture blocked).
        </span>
      </div>
    </div>
  )

  return (
    <Card data-testid="panorama-360-viewer">
      <CardHeader className="border-b border-border-subtle pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-accent-text uppercase">
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Virtual Tour</span>
            </span>
            <CardTitle className="mt-1">360° Panorama View</CardTitle>
          </div>
          <Badge variant="accent">Drag to Look Around</Badge>
        </div>

        {panoramas.length > 1 ? (
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Select 360 view">
            {panoramas.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={idx === selectedIdx}
                onClick={() => {
                  setSelectedIdx(idx)
                  setFallbackActive(false)
                }}
                className={cn(
                  'min-h-[44px] cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors',
                  idx === selectedIdx
                    ? 'border-copper bg-[var(--accent-tint)] text-ink'
                    : 'border-border-subtle bg-muted/60 text-ink-secondary hover:text-ink',
                )}
              >
                {item.caption ?? `Panorama ${String(idx + 1)}`}
              </button>
            ))}
          </div>
        ) : null}
      </CardHeader>

      <CardContent className="p-4 sm:p-6">
        <div className="relative aspect-[16/9] min-h-[280px] overflow-hidden rounded-2xl border border-border-subtle bg-navy">
          {showStaticFallback ? (
            staticFallback
          ) : (
            <PanoramaBoundary
              fallback={staticFallback}
              onErrorFallback={() => {
                setFallbackActive(true)
              }}
            >
              <Suspense fallback={staticFallback}>
                <LazyPanorama360Canvas
                  imageUrl={optimizedUrl}
                  reducedMotion={reducedMotion}
                  onErrorFallback={() => {
                    setFallbackActive(true)
                  }}
                />
              </Suspense>
            </PanoramaBoundary>
          )}
        </div>
        {activePanorama.caption ? (
          <p className="mt-3 text-sm text-ink-secondary">{activePanorama.caption}</p>
        ) : null}
      </CardContent>
    </Card>
  )
}
