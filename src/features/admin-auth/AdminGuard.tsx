import { Loader2 } from 'lucide-react'
import { type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { useAuth } from '@/features/admin-auth/auth-context'

interface AdminGuardProps {
  children: ReactNode
}

/**
 * Protects `/admin/*` routes, allowing only authenticated active admin profiles.
 * Redirects unauthenticated or inactive users to `/admin/login` while preserving the return path.
 */
export function AdminGuard({ children }: AdminGuardProps) {
  const { status, profile } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="admin-auth-loading"
        className="flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas px-4 text-ink"
      >
        <Loader2 className="h-7 w-7 animate-spin text-accent-text" aria-hidden="true" />
        <p className="text-sm font-medium text-ink-secondary">
          Verifying partner session&hellip;
        </p>
      </div>
    )
  }

  if (status !== 'authenticated' || !profile?.is_active) {
    const returnPath = `${location.pathname}${location.search}`
    return <Navigate to="/admin/login" state={{ from: returnPath }} replace />
  }

  return <>{children}</>
}
