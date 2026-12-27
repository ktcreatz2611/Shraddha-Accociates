import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Star,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react'
import { type ChangeEvent, type DragEvent, useMemo, useRef, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/features/admin-auth/auth-context'
import {
  ADMIN_PROPERTIES_QUERY_KEY,
  fetchPropertyMedia,
  insertPropertyMedia,
  invokeDeleteMedia,
  invokeSignUpload,
  propertyMediaQueryKey,
  setPropertyCoverMedia,
  swapMediaSortOrder,
  updateMediaCaption,
  uploadBlobToCloudinary,
} from '@/features/admin-properties/api'
import { ConfirmDeleteDialog } from '@/features/admin-properties/ConfirmDeleteDialog'
import { mediaCaptionSchema } from '@/features/admin-properties/schemas'
import {
  CLOUDINARY_MANAGED_PREFIX,
  MEDIA_TYPE_LABELS,
  type MediaType,
  type PropertyMediaRecord,
} from '@/features/admin-properties/types'
import { cn } from '@/lib/cn'
import { processImageForUpload } from '@/lib/imageProcessor'

type UploadStage = 'processing' | 'signing' | 'uploading' | 'saved' | 'error'

interface UploadQueueItem {
  localId: string
  fileName: string
  mediaType: MediaType
  stage: UploadStage
  detail: string
}

const STAGE_LABELS: Record<UploadStage, string> = {
  processing: 'Processing',
  signing: 'Signing',
  uploading: 'Uploading',
  saved: 'Saved',
  error: 'Error',
}

interface MediaGalleryManagerProps {
  propertyId: string
}

const MEDIA_TABS: readonly MediaType[] = ['photo', 'floor_plan', 'panorama_360']

export function MediaGalleryManager({ propertyId }: MediaGalleryManagerProps) {
  const { profile } = useAuth()
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [activeTab, setActiveTab] = useState<MediaType>('photo')
  const [isDragging, setIsDragging] = useState(false)
  const [queue, setQueue] = useState<UploadQueueItem[]>([])
  const [galleryFeedback, setGalleryFeedback] = useState<string | null>(null)
  const [galleryError, setGalleryError] = useState<string | null>(null)

  const [editingCaptionId, setEditingCaptionId] = useState<string | null>(null)
  const [captionDraft, setCaptionDraft] = useState('')
  const [captionError, setCaptionError] = useState<string | null>(null)

  const [deleteTarget, setDeleteTarget] = useState<PropertyMediaRecord | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const mediaQuery = useQuery({
    queryKey: propertyMediaQueryKey(propertyId),
    queryFn: () => fetchPropertyMedia(propertyId),
  })

  const allMedia = useMemo(() => mediaQuery.data ?? [], [mediaQuery.data])
  const tabMedia = useMemo(
    () => allMedia.filter((item) => item.media_type === activeTab),
    [allMedia, activeTab],
  )

  const mediaCounts = useMemo(() => {
    const counts: Record<MediaType, number> = {
      photo: 0,
      floor_plan: 0,
      panorama_360: 0,
    }
    for (const item of allMedia) {
      counts[item.media_type] += 1
    }
    return counts
  }, [allMedia])

  function updateQueueItem(localId: string, patch: Partial<UploadQueueItem>) {
    setQueue((prev) =>
      prev.map((entry) => (entry.localId === localId ? { ...entry, ...patch } : entry)),
    )
  }

  async function processAndUploadFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList)
    if (files.length === 0) return

    setGalleryError(null)
    setGalleryFeedback(null)

    const currentMaxOrder = allMedia.reduce((max, item) => Math.max(max, item.sort_order), -1)
    let nextSortOrder = currentMaxOrder + 1
    let hasCover = allMedia.some((item) => item.is_cover)

    for (const file of files) {
      const localId = `${String(Date.now())}-${Math.random().toString(36).slice(2, 8)}`
      setQueue((prev) => [
        {
          localId,
          fileName: file.name,
          mediaType: activeTab,
          stage: 'processing',
          detail: 'Stripping EXIF, resizing, and watermarking…',
        },
        ...prev,
      ])

      try {
        // 1. Client-side Canvas pipeline
        const processed = await processImageForUpload(file, activeTab)

        // 2. Request short-lived SHA-1 Cloudinary signature
        updateQueueItem(localId, {
          stage: 'signing',
          detail: `Optimized to ${(processed.processedBytes / 1024).toFixed(0)} KB. Requesting signature…`,
        })
        const signed = await invokeSignUpload(propertyId, activeTab)

        // 3. Direct browser upload to Cloudinary
        updateQueueItem(localId, {
          stage: 'uploading',
          detail: 'Uploading directly to Cloudinary CDN…',
        })
        const uploaded = await uploadBlobToCloudinary(
          propertyId,
          processed.blob,
          processed.fileName,
          signed,
        )

        // 4. Insert record into Postgres property_media (triggers MEDIA_UPLOAD audit log)
        const shouldBeCover = activeTab === 'photo' && !hasCover
        await insertPropertyMedia({
          propertyId,
          mediaType: activeTab,
          publicId: uploaded.public_id,
          secureUrl: uploaded.secure_url,
          sortOrder: nextSortOrder,
          isCover: shouldBeCover,
          uploadedBy: profile?.id ?? null,
        })

        nextSortOrder += 1
        if (shouldBeCover) hasCover = true

        updateQueueItem(localId, {
          stage: 'saved',
          detail: `Saved (${(processed.processedBytes / 1024).toFixed(0)} KB ${processed.mimeType === 'image/webp' ? 'WebP' : 'JPEG'}).`,
        })
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Upload failed.'
        updateQueueItem(localId, {
          stage: 'error',
          detail: message,
        })
      }
    }

    await queryClient.invalidateQueries({ queryKey: propertyMediaQueryKey(propertyId) })
    await queryClient.invalidateQueries({ queryKey: ADMIN_PROPERTIES_QUERY_KEY })
  }

  function handleFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) {
      void processAndUploadFiles(event.target.files)
    }
    event.target.value = ''
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(false)
    if (event.dataTransfer.files.length > 0) {
      void processAndUploadFiles(event.dataTransfer.files)
    }
  }

  const coverMutation = useMutation({
    mutationFn: async (mediaId: string) => setPropertyCoverMedia(propertyId, mediaId),
    onSuccess: () => {
      setGalleryError(null)
      setGalleryFeedback('Updated property cover image.')
      void queryClient.invalidateQueries({ queryKey: propertyMediaQueryKey(propertyId) })
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROPERTIES_QUERY_KEY })
    },
    onError: (err: Error) => {
      setGalleryError(err.message)
    },
  })

  const captionMutation = useMutation({
    mutationFn: async ({ mediaId, caption }: { mediaId: string; caption: string | null }) =>
      updateMediaCaption(mediaId, caption),
    onSuccess: () => {
      setEditingCaptionId(null)
      setCaptionDraft('')
      setCaptionError(null)
      setGalleryFeedback('Updated media caption.')
      void queryClient.invalidateQueries({ queryKey: propertyMediaQueryKey(propertyId) })
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROPERTIES_QUERY_KEY })
    },
    onError: (err: Error) => {
      setCaptionError(err.message)
    },
  })

  const reorderMutation = useMutation({
    mutationFn: async ({
      first,
      second,
    }: {
      first: { id: string; sort_order: number }
      second: { id: string; sort_order: number }
    }) => swapMediaSortOrder(first, second),
    onSuccess: () => {
      setGalleryError(null)
      setGalleryFeedback('Updated media order.')
      void queryClient.invalidateQueries({ queryKey: propertyMediaQueryKey(propertyId) })
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROPERTIES_QUERY_KEY })
    },
    onError: (err: Error) => {
      setGalleryError(err.message)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (mediaId: string) => invokeDeleteMedia(mediaId),
    onSuccess: () => {
      setDeleteTarget(null)
      setDeleteError(null)
      setGalleryFeedback('Deleted media asset and logged removal.')
      void queryClient.invalidateQueries({ queryKey: propertyMediaQueryKey(propertyId) })
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROPERTIES_QUERY_KEY })
    },
    onError: (err: Error) => {
      setDeleteError(err.message)
    },
  })

  function handleMove(index: number, direction: 'up' | 'down') {
    const neighborIndex = direction === 'up' ? index - 1 : index + 1
    const current = tabMedia[index]
    const neighbor = tabMedia[neighborIndex]
    if (!current || !neighbor) return

    const firstOrder =
      current.sort_order === neighbor.sort_order ? index : current.sort_order
    const secondOrder =
      current.sort_order === neighbor.sort_order ? neighborIndex : neighbor.sort_order

    reorderMutation.mutate({
      first: { id: current.id, sort_order: firstOrder },
      second: { id: neighbor.id, sort_order: secondOrder },
    })
  }

  function saveCaption(mediaId: string) {
    const parsed = mediaCaptionSchema.safeParse(captionDraft)
    if (!parsed.success) {
      setCaptionError(parsed.error.issues[0]?.message ?? 'Invalid caption.')
      return
    }
    const normalized = parsed.data.length > 0 ? parsed.data : null
    captionMutation.mutate({ mediaId, caption: normalized })
  }

  return (
    <Card data-testid="media-gallery-manager">
      <CardHeader>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Media Gallery Pipeline</CardTitle>
            <p className="mt-1 text-sm text-ink-secondary">
              Images are stripped of EXIF/GPS metadata, resized in-browser (
              {activeTab === 'panorama_360' ? 'max 2400px' : 'max 1600px'}), watermarked, and uploaded
              directly to Cloudinary.
            </p>
          </div>
          <Badge variant="gold">{allMedia.length} total assets</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Media Type Tabs */}
        <div
          role="tablist"
          aria-label="Property media categories"
          className="flex flex-wrap gap-2 border-b border-border-subtle pb-3"
        >
          {MEDIA_TABS.map((tab) => {
            const active = activeTab === tab
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveTab(tab)
                }}
                data-testid={`media-tab-${tab}`}
                className={cn(
                  'inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]',
                  active
                    ? 'bg-navy text-alabaster dark:bg-copper dark:text-navy'
                    : 'bg-muted text-ink hover:bg-muted/80',
                )}
              >
                <span>{MEDIA_TYPE_LABELS[tab]}</span>
                <span className="rounded-full bg-black/15 px-2 py-0.5 text-xs dark:bg-white/20">
                  {mediaCounts[tab]}
                </span>
              </button>
            )
          })}
        </div>

        {/* Drag-and-Drop Zone */}
        <div
          role="region"
          aria-label="Upload property media dropzone"
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => {
            setIsDragging(false)
          }}
          onDrop={handleDrop}
          className={cn(
            'flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors',
            isDragging
              ? 'border-accent-solid bg-[var(--accent-tint)]'
              : 'border-border-strong bg-muted/40',
          )}
        >
          <UploadCloud className="h-10 w-10 text-accent-text" aria-hidden="true" />
          <p className="mt-3 text-base font-semibold text-ink">
            Drag & drop {MEDIA_TYPE_LABELS[activeTab].toLowerCase()} here
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            JPEG, PNG, WebP, or AVIF · Max 15 MB raw · Auto-watermarked WebP target ≤ 300 KB
          </p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={handleFileInputChange}
            className="sr-only"
            data-testid="media-file-input"
            aria-label={`Select ${MEDIA_TYPE_LABELS[activeTab]} to upload`}
          />
          <Button
            type="button"
            variant="outline"
            className="mt-4"
            onClick={() => {
              fileInputRef.current?.click()
            }}
            data-testid="media-upload-button"
          >
            <UploadCloud className="h-4 w-4" aria-hidden="true" />
            <span>Select Files</span>
          </Button>
        </div>

        {/* Per-file Progress Queue */}
        {queue.length > 0 ? (
          <div className="space-y-2" aria-live="polite" data-testid="media-upload-queue">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold tracking-wider text-ink-muted uppercase">
                Upload Activity
              </p>
              <button
                type="button"
                onClick={() => {
                  setQueue((prev) => prev.filter((item) => item.stage !== 'saved'))
                }}
                className="cursor-pointer text-xs font-semibold text-ink-muted hover:text-ink"
              >
                Clear completed
              </button>
            </div>
            {queue.map((item) => (
              <div
                key={item.localId}
                className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface px-4 py-3 text-sm"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink">{item.fileName}</p>
                  <p
                    className={cn(
                      'truncate text-xs',
                      item.stage === 'error'
                        ? 'font-medium text-red-700 dark:text-red-300'
                        : 'text-ink-muted',
                    )}
                  >
                    {item.detail}
                  </p>
                </div>
                <Badge
                  variant={
                    item.stage === 'saved'
                      ? 'gold'
                      : item.stage === 'error'
                        ? 'outline'
                        : 'accent'
                  }
                  className={
                    item.stage === 'error'
                      ? 'border-red-400 text-red-700 dark:border-red-500/60 dark:text-red-300'
                      : ''
                  }
                >
                  {item.stage === 'processing' ||
                  item.stage === 'signing' ||
                  item.stage === 'uploading' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : item.stage === 'saved' ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{STAGE_LABELS[item.stage]}</span>
                </Badge>
              </div>
            ))}
          </div>
        ) : null}

        {galleryFeedback ? (
          <div
            role="status"
            data-testid="media-gallery-feedback"
            className="rounded-xl border border-emerald-500/40 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
          >
            {galleryFeedback}
          </div>
        ) : null}

        {galleryError ? (
          <div
            role="alert"
            className="rounded-xl border border-red-400/60 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-800 dark:bg-red-950/50 dark:text-red-200"
          >
            {galleryError}
          </div>
        ) : null}

        {/* Existing Media Grid */}
        {mediaQuery.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-56 animate-pulse rounded-xl border border-border-subtle bg-muted/60"
              />
            ))}
          </div>
        ) : tabMedia.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-border-subtle bg-muted/30 py-10 text-center">
            <ImageIcon className="h-8 w-8 text-ink-muted" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-ink-secondary">
              No {MEDIA_TYPE_LABELS[activeTab].toLowerCase()} uploaded yet.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="media-grid">
            {tabMedia.map((item, index) => {
              const isEditingThis = editingCaptionId === item.id
              const isManaged = item.cloudinary_public_id.startsWith(CLOUDINARY_MANAGED_PREFIX)

              return (
                <article
                  key={item.id}
                  data-testid={`media-item-${String(index)}`}
                  className="flex flex-col overflow-hidden rounded-xl border border-border-subtle bg-surface"
                >
                  <div className="relative h-44 bg-muted">
                    <img
                      src={item.secure_url}
                      alt={item.caption ?? `${MEDIA_TYPE_LABELS[item.media_type]} ${String(index + 1)}`}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                    {item.is_cover ? (
                      <div className="absolute top-2 left-2">
                        <Badge variant="gold" data-testid={`media-cover-badge-${String(index)}`}>
                          <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                          <span>Cover</span>
                        </Badge>
                      </div>
                    ) : null}
                  </div>

                  <div className="flex flex-1 flex-col gap-3 p-3.5">
                    {isEditingThis ? (
                      <div className="space-y-2">
                        <Input
                          value={captionDraft}
                          onChange={(e) => {
                            setCaptionDraft(e.target.value)
                          }}
                          placeholder="Add descriptive caption…"
                          aria-label="Edit media caption"
                          hasError={Boolean(captionError)}
                          data-testid="media-caption-input"
                        />
                        {captionError ? (
                          <p className="text-xs text-red-700 dark:text-red-300">{captionError}</p>
                        ) : null}
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            size="md"
                            variant="primary"
                            className="flex-1"
                            disabled={captionMutation.isPending}
                            onClick={() => {
                              saveCaption(item.id)
                            }}
                            data-testid="media-caption-save"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Save</span>
                          </Button>
                          <Button
                            type="button"
                            size="md"
                            variant="outline"
                            onClick={() => {
                              setEditingCaptionId(null)
                              setCaptionError(null)
                            }}
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 text-xs leading-relaxed text-ink-secondary">
                          {item.caption ?? (
                            <span className="italic text-ink-muted">No caption</span>
                          )}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCaptionId(item.id)
                            setCaptionDraft(item.caption ?? '')
                            setCaptionError(null)
                          }}
                          aria-label={`Edit caption for item ${String(index + 1)}`}
                          className="inline-flex min-h-[36px] min-w-[36px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-muted hover:text-ink"
                          data-testid={`media-edit-caption-${String(index)}`}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}

                    <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-border-subtle pt-3">
                      <Button
                        type="button"
                        variant={item.is_cover ? 'secondary' : 'outline'}
                        size="md"
                        disabled={item.is_cover || coverMutation.isPending}
                        onClick={() => {
                          coverMutation.mutate(item.id)
                        }}
                        className="flex-1 px-3 text-xs"
                        data-testid={`media-set-cover-${String(index)}`}
                      >
                        <Star className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{item.is_cover ? 'Cover' : 'Set Cover'}</span>
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={index === 0 || reorderMutation.isPending}
                        aria-label={`Move media item ${String(index + 1)} up`}
                        onClick={() => {
                          handleMove(index, 'up')
                        }}
                        className="min-h-[38px] min-w-[38px]"
                        data-testid={`media-move-up-${String(index)}`}
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={index === tabMedia.length - 1 || reorderMutation.isPending}
                        aria-label={`Move media item ${String(index + 1)} down`}
                        onClick={() => {
                          handleMove(index, 'down')
                        }}
                        className="min-h-[38px] min-w-[38px]"
                        data-testid={`media-move-down-${String(index)}`}
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={!isManaged || deleteMutation.isPending}
                        title={
                          isManaged
                            ? 'Delete media asset'
                            : 'Legacy seed placeholder cannot be destroyed via Cloudinary API'
                        }
                        aria-label={`Delete media item ${String(index + 1)}`}
                        onClick={() => {
                          setDeleteError(null)
                          setDeleteTarget(item)
                        }}
                        className="border-red-300 text-red-700 hover:bg-red-50 dark:border-red-500/40 dark:text-red-300 dark:hover:bg-red-950/40"
                        data-testid={`media-delete-${String(index)}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </CardContent>

      <ConfirmDeleteDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null)
            setDeleteError(null)
          }
        }}
        title="Delete Media Asset"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.caption ?? deleteTarget.cloudinary_public_id}" from Cloudinary and this listing?`
            : 'Delete this media asset?'
        }
        confirmLabel="Delete Media"
        isDeleting={deleteMutation.isPending}
        errorMessage={deleteError}
        testId="confirm-delete-media-dialog"
        onConfirm={() => {
          if (deleteTarget) {
            deleteMutation.mutate(deleteTarget.id)
          }
        }}
      />
    </Card>
  )
}
