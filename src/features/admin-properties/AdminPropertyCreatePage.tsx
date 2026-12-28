import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/admin-auth/auth-context'
import {
  ACTIVE_PARTNERS_QUERY_KEY,
  ADMIN_PROPERTIES_QUERY_KEY,
  createProperty,
  fetchActivePartners,
  invokeMatchPropertyAlerts,
} from '@/features/admin-properties/api'
import { PropertyForm } from '@/features/admin-properties/PropertyForm'
import type { PropertyFormValues } from '@/features/admin-properties/schemas'

export function AdminPropertyCreatePage() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [serverError, setServerError] = useState<string | null>(null)

  const partnersQuery = useQuery({
    queryKey: ACTIVE_PARTNERS_QUERY_KEY,
    queryFn: fetchActivePartners,
  })

  const createMutation = useMutation({
    mutationFn: async (values: PropertyFormValues) => createProperty(values, profile?.id ?? null),
    onSuccess: (created) => {
      setServerError(null)
      void queryClient.invalidateQueries({ queryKey: ADMIN_PROPERTIES_QUERY_KEY })
      if (created.status === 'available') {
        void invokeMatchPropertyAlerts(created.id)
      }
      void navigate(`/admin/properties/${created.id}/edit`, { replace: true })
    },
    onError: (err: Error) => {
      setServerError(err.message)
    },
  })

  return (
    <div data-testid="admin-property-create-route" className="space-y-6">
      <div className="space-y-3">
        <Button asChild variant="outline" size="md">
          <Link to="/admin/properties">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Properties</span>
          </Link>
        </Button>

        <div>
          <Badge variant="accent">New Listing</Badge>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Add Property
          </h1>
          <p className="mt-2 text-base text-ink-secondary">
            Save property details and 3D floor-plate configuration first, then upload watermarked
            photos, floor plans, and 360° panoramas on the next screen.
          </p>
        </div>
      </div>

      <PropertyForm
        mode="create"
        partners={partnersQuery.data ?? []}
        defaultPartnerId={profile?.id ?? null}
        isSubmitting={createMutation.isPending}
        serverError={serverError}
        onSubmit={(values) => {
          createMutation.mutate(values)
        }}
        onCancel={() => {
          void navigate('/admin/properties')
        }}
      />
    </div>
  )
}
