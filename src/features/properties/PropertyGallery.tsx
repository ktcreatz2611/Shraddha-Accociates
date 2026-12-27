import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ChevronLeft, ChevronRight, Expand, Image as ImageIcon, Map, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { PropertyCoverImage } from '@/features/properties/PropertyCoverImage'
import type { PublicPropertyMedia } from '@/features/properties/types'
import { getResponsiveCloudinaryUrl } from '@/lib/cloudinaryUrl'
import { cn } from '@/lib/cn'

type GalleryTab = 'photos' | 'floor_plans'

interface PropertyGalleryProps {
  media: readonly PublicPropertyMedia[]
  propertyTitle: string
}

/**
 * Primary property showcase, thumbnail strip, conditional Floor Plan tab,
 * and keyboard-accessible Lightbox dialog (Prev/Next, ArrowLeft/ArrowRight, Escape).
 */
export function PropertyGallery({ media, propertyTitle }: PropertyGalleryProps) {
  const photos = media.filter((m) => m.media_type === 'photo')
  const floorPlans = media.filter((m) => m.media_type === 'floor_plan')
  const hasFloorPlans = floorPlans.length > 0

  const [activeTab, setActiveTab] = useState<GalleryTab>('photos')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)

  const activeItems = activeTab === 'floor_plans' && hasFloorPlans ? floorPlans : photos
  const currentItem = activeItems[selectedIndex] ?? activeItems[0]

  const stepImage = useCallback(
    (delta: number) => {
      if (activeItems.length <= 1) return
      setSelectedIndex((prev) => (prev + delta + activeItems.length) % activeItems.length)
    },
    [activeItems.length],
  )

  useEffect(() => {
    if (!lightboxOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        stepImage(1)
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        stepImage(-1)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [lightboxOpen, stepImage])

  const lightboxUrl =
    getResponsiveCloudinaryUrl(currentItem?.secure_url, 1600) ?? currentItem?.secure_url ?? ''

  return (
    <section aria-label="Property gallery" className="space-y-4">
      {hasFloorPlans ? (
        <div
          role="tablist"
          aria-label="Gallery view tabs"
          className="inline-flex flex-wrap gap-2 rounded-xl bg-muted/70 p-1.5"
        >
          <button
            type="button"
            role="tab"
            id="gallery-tab-photos"
            aria-selected={activeTab === 'photos'}
            aria-controls="gallery-panel"
            data-testid="gallery-tab-photos"
            onClick={() => {
              setActiveTab('photos')
              setSelectedIndex(0)
            }}
            className={cn(
              'inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors',
              activeTab === 'photos'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-secondary hover:text-ink',
            )}
          >
            <ImageIcon className="h-4 w-4" aria-hidden="true" />
            <span>Photos ({photos.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            id="gallery-tab-floor-plans"
            aria-selected={activeTab === 'floor_plans'}
            aria-controls="gallery-panel"
            data-testid="gallery-tab-floor-plans"
            onClick={() => {
              setActiveTab('floor_plans')
              setSelectedIndex(0)
            }}
            className={cn(
              'inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors',
              activeTab === 'floor_plans'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-secondary hover:text-ink',
            )}
          >
            <Map className="h-4 w-4" aria-hidden="true" />
            <span>Floor Plan ({floorPlans.length})</span>
          </button>
        </div>
      ) : null}

      <div
        id="gallery-panel"
        role={hasFloorPlans ? 'tabpanel' : undefined}
        aria-labelledby={
          hasFloorPlans
            ? activeTab === 'floor_plans'
              ? 'gallery-tab-floor-plans'
              : 'gallery-tab-photos'
            : undefined
        }
        className="overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]"
      >
        <div className="group relative">
          <PropertyCoverImage
            src={currentItem?.secure_url}
            alt={currentItem?.caption ?? `${propertyTitle} showcase image`}
            width={1200}
            aspectClassName="aspect-[16/10]"
            sizes="(max-width: 1024px) 100vw, 66vw"
            priority
          />

          {currentItem ? (
            <button
              type="button"
              onClick={() => {
                setLightboxOpen(true)
              }}
              aria-label="Open full-screen photo lightbox"
              data-testid="open-lightbox-button"
              className="absolute right-3 bottom-3 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-white/25 bg-navy/85 px-4 py-2 text-xs font-semibold text-alabaster backdrop-blur-xs transition-colors hover:bg-navy"
            >
              <Expand className="h-4 w-4" aria-hidden="true" />
              <span>View Lightbox</span>
            </button>
          ) : null}

          {activeItems.length > 1 ? (
            <div className="pointer-events-none absolute top-1/2 right-3 left-3 flex -translate-y-1/2 items-center justify-between">
              <button
                type="button"
                aria-label="Previous image"
                onClick={() => {
                  stepImage(-1)
                }}
                className="pointer-events-auto inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-navy/80 text-alabaster backdrop-blur-xs transition-colors hover:bg-navy"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={() => {
                  stepImage(1)
                }}
                className="pointer-events-auto inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-navy/80 text-alabaster backdrop-blur-xs transition-colors hover:bg-navy"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>

        {currentItem?.caption ? (
          <p className="border-t border-border-subtle px-4 py-2.5 text-sm text-ink-secondary">
            {currentItem.caption}
          </p>
        ) : null}
      </div>

      {/* Thumbnail Strip */}
      {activeItems.length > 1 ? (
        <div
          aria-label="Gallery thumbnails"
          className="flex gap-2.5 overflow-x-auto pb-1"
        >
          {activeItems.map((item, idx) => {
            const isSelected = idx === selectedIndex
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={isSelected}
                aria-label={item.caption ?? `View image ${String(idx + 1)}`}
                onClick={() => {
                  setSelectedIndex(idx)
                }}
                className={cn(
                  'relative w-24 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 transition-all',
                  isSelected
                    ? 'border-copper shadow-sm'
                    : 'border-border-subtle opacity-75 hover:opacity-100',
                )}
              >
                <PropertyCoverImage
                  src={item.secure_url}
                  alt=""
                  width={240}
                  aspectClassName="aspect-[16/10]"
                />
              </button>
            )
          })}
        </div>
      ) : null}

      {/* Full-Screen Accessible Lightbox Dialog */}
      <DialogPrimitive.Root open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xs" />
          <DialogPrimitive.Content
            data-testid="gallery-lightbox"
            className="fixed inset-4 z-50 flex flex-col justify-between rounded-2xl border border-white/15 bg-[#0A1322] p-4 text-alabaster shadow-2xl focus:outline-none sm:inset-8 sm:p-6"
          >
            <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3">
              <div className="min-w-0">
                <DialogPrimitive.Title className="truncate font-display text-lg font-semibold text-alabaster">
                  {propertyTitle}
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-xs text-slate-300">
                  Image {selectedIndex + 1} of {activeItems.length}
                  {currentItem?.caption ? ` — ${currentItem.caption}` : ''}
                </DialogPrimitive.Description>
              </div>
              <DialogPrimitive.Close
                aria-label="Close lightbox"
                data-testid="lightbox-close-button"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/20 bg-white/10 text-alabaster hover:bg-white/20"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </DialogPrimitive.Close>
            </div>

            <div className="relative my-4 flex min-h-0 flex-1 items-center justify-center overflow-hidden">
              {lightboxUrl ? (
                <img
                  src={lightboxUrl}
                  alt={currentItem?.caption ?? `${propertyTitle} enlarged image`}
                  className="max-h-full max-w-full rounded-xl object-contain"
                />
              ) : null}

              {activeItems.length > 1 ? (
                <>
                  <button
                    type="button"
                    aria-label="Previous lightbox image"
                    data-testid="lightbox-prev-button"
                    onClick={() => {
                      stepImage(-1)
                    }}
                    className="absolute top-1/2 left-2 inline-flex h-12 w-12 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-navy/85 text-alabaster hover:bg-navy"
                  >
                    <ChevronLeft className="h-6 w-6" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next lightbox image"
                    data-testid="lightbox-next-button"
                    onClick={() => {
                      stepImage(1)
                    }}
                    className="absolute top-1/2 right-2 inline-flex h-12 w-12 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-navy/85 text-alabaster hover:bg-navy"
                  >
                    <ChevronRight className="h-6 w-6" aria-hidden="true" />
                  </button>
                </>
              ) : null}
            </div>

            <p className="text-center text-xs text-slate-300">
              Use Arrow Left / Arrow Right keys to browse, or press Escape to close.
            </p>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </section>
  )
}
