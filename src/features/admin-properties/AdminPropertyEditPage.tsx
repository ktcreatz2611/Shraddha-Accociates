import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, ArrowLeft, CheckCircle2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useAuth } from '@/features/admin-auth/auth-context'
import {
  ACTIVE_PARTNERS_QUERY_KEY,
  ADMIN_PROPERTIES_QUERY_KEY,
  fetchActivePartners,
  fetchPropertyById,
  invokeMatchPropertyAlerts,
  propertyDetailQueryKey,
  updateProperty,
} from '@/features/admin-properties/api'
import { MediaGalleryManager } from '@/features/admin-properties/MediaGalleryManager'
import { PropertyForm } from '@/features/admin-properties/PropertyForm'
import type { PropertyFormValues } from '@/features/admin-properties/schemas'

export function AdminPropertyEditPage() {
  const { id } = useParams<{ id: string }>()
  const propertyId = id ?? ''
  const { profile } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [serverError, setServerError] = useState<string | null>(null)
  const [savedNotice, setSavedNotice] = useState<string | null>(null)

  const propertyQuery = useQuery({
    queryKey: propertyDetailQueryKey(propertyId),
    queryFn: () => fetchPropertyById(propertyId),
    enabled: Boolean(propertyId),
  })

  const partnersQuery = useQuery({
    queryKey: ACTIVE_PARTNERS_QUERY_KEY,
    queryFn: fetchActivePartners,
  })

  const updateMutation = useMutation({
    mutationFn: async (values: PropertyFormValues) => {
      const previousStatus = propertyQuery.data?.status
      const updated = await updateProperty(propertyId, values, profile?.id ?? null)
      return {
        updated,
        becameAvailable: previousStatus !== 'available' && updated.status === 'available',
      }
    },
    onSuccess: ({ updated, becameAvailable }) => {
      setServerError(null)
      setSavedNotice(`Saved changes to "${updated.title}".`)
      queryClient.setQueryData(propertyDetailQueryKey(propertyId), updated)
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROPERTIES_QUERY_KEY })
      if (becameAvailable) {
        void invokeMatchPropertyAlerts(updated.id)
      }
    },
    onError: (err: Error) => {
      setSavedNotice(null)
      setServerError(err.message)
    },
  })

  return (
    <div data-testid="admin-property-edit-route" className="space-y-8">
      <div className="space-y-3">
        <Button asChild variant="outline" size="md">
          <Link to="/admin/properties">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Properties</span>
          </Link>
        </Button>

        <div>
          <Badge variant="accent">Edit Listing</Badge>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {propertyQuery.data ? propertyQuery.data.title : 'Edit Property'}
          </h1>
          <p className="mt-2 text-base text-ink-secondary">
            Update listing details, adjust 3D floor-plate configuration, and manage watermarked
            Cloudinary media.
          </p>
        </div>
      </div>

      {savedNotice ? (
        <div
          role="status"
          data-testid="property-save-success"
          className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{savedNotice}</span>
        </div>
      ) : null}

      {propertyQuery.isLoading ? (
        <div className="space-y-4">
          <div className="h-64 animate-pulse rounded-2xl border border-border-subtle bg-muted/60" />
          <div className="h-48 animate-pulse rounded-2xl border border-border-subtle bg-muted/60" />
        </div>
      ) : propertyQuery.isError || !propertyQuery.data ? (
        <Card role="alert">
          <CardContent className="flex flex-col items-start gap-3 py-8">
            <div className="flex items-center gap-2 text-red-700 dark:text-red-300">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
              <h2 className="font-semibold">Unable to load property</h2>
            </div>
            <p className="text-sm text-ink-secondary">
              {propertyQuery.error instanceof Error
                ? propertyQuery.error.message
                : 'Property record not found.'}
            </p>
            <Button asChild variant="outline">
              <Link to="/admin/properties">Return to Properties</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <PropertyForm
            key={propertyQuery.data.updated_at}
            mode="edit"
            initialProperty={propertyQuery.data}
            partners={partnersQuery.data ?? []}
            isSubmitting={updateMutation.isPending}
            serverError={serverError}
            onSubmit={(values) => {
              setSavedNotice(null)
              updateMutation.mutate(values)
            }}
            onCancel={() => {
              void navigate('/admin/properties')
            }}
          />

          <MediaGalleryManager propertyId={propertyQuery.data.id} />
        </>
      )}
    </div>
  )
}
