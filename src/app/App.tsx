import { lazy, Suspense } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'

import { PublicLayout } from '@/components/layout/PublicLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { AdminGuard } from '@/features/admin-auth/AdminGuard'
import { AdminLoginPage } from '@/features/admin-auth/AdminLoginPage'
import { AdminLayout } from '@/features/admin-layout/AdminLayout'
import { HomePage } from '@/features/home/HomePage'

const PropertiesExplorerPage = lazy(() =>
  import('@/features/properties/PropertiesExplorerPage').then((m) => ({
    default: m.PropertiesExplorerPage,
  })),
)

const PropertyDetailPage = lazy(() =>
  import('@/features/properties/PropertyDetailPage').then((m) => ({
    default: m.PropertyDetailPage,
  })),
)

const ContactPage = lazy(() =>
  import('@/features/inquiries/ContactPage').then((m) => ({
    default: m.ContactPage,
  })),
)

const MasterDashboardPage = lazy(() =>
  import('@/features/admin-dashboard/MasterDashboardPage').then((m) => ({
    default: m.MasterDashboardPage,
  })),
)
const AdminPropertiesListPage = lazy(() =>
  import('@/features/admin-properties/AdminPropertiesListPage').then((m) => ({
    default: m.AdminPropertiesListPage,
  })),
)
const AdminPropertyCreatePage = lazy(() =>
  import('@/features/admin-properties/AdminPropertyCreatePage').then((m) => ({
    default: m.AdminPropertyCreatePage,
  })),
)
const AdminPropertyEditPage = lazy(() =>
  import('@/features/admin-properties/AdminPropertyEditPage').then((m) => ({
    default: m.AdminPropertyEditPage,
  })),
)
const AdminMessagesPage = lazy(() =>
  import('@/features/admin-messages/AdminMessagesPage').then((m) => ({
    default: m.AdminMessagesPage,
  })),
)
const AdminTeamPage = lazy(() =>
  import('@/features/admin-team/AdminTeamPage').then((m) => ({
    default: m.AdminTeamPage,
  })),
)

function AdminRouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[40vh] flex-col gap-4 py-8"
    >
      <div className="h-10 w-56 animate-pulse rounded-xl bg-muted" />
      <div className="h-48 w-full animate-pulse rounded-2xl bg-muted/70" />
      <span className="sr-only">Loading admin properties view…</span>
    </div>
  )
}

interface PlaceholderProps {
  testId: string
  heading: string
  badge: string
  description: string
  backLabel?: string
  backTo?: string
}

function StyledPlaceholder({
  testId,
  heading,
  badge,
  description,
  backLabel = 'Back to Home',
  backTo = '/',
}: PlaceholderProps) {
  return (
    <main
      data-testid={testId}
      className="mx-auto flex min-h-[65vh] max-w-4xl flex-col items-start justify-center px-4 py-16 sm:px-6 lg:px-8"
    >
      <Badge variant="accent">{badge}</Badge>
      <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
        {heading}
      </h1>
      <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink-secondary">{description}</p>
      <div className="mt-6">
        <Button asChild variant="outline">
          <Link to={backTo}>{backLabel}</Link>
        </Button>
      </div>
    </main>
  )
}

function PublicDetailFallback() {
  return (
    <main
      role="status"
      aria-live="polite"
      className="mx-auto min-h-[70vh] max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8"
    >
      <div className="h-8 w-64 animate-pulse rounded-xl bg-muted" />
      <div className="aspect-[16/9] w-full animate-pulse rounded-2xl bg-muted/70" />
      <span className="sr-only">Loading property details…</span>
    </main>
  )
}

function NotFoundRoute() {
  return (
    <StyledPlaceholder
      testId="not-found-route"
      badge="404"
      heading="404 — Page Not Found"
      description="The requested page could not be found. Return to the Shraddha Associates homepage or explore verified Greater Noida services."
    />
  )
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            <PublicLayout>
              <HomePage />
            </PublicLayout>
          }
        />
        <Route
          path="/properties"
          element={
            <PublicLayout>
              <Suspense fallback={<PublicDetailFallback />}>
                <PropertiesExplorerPage />
              </Suspense>
            </PublicLayout>
          }
        />
        <Route
          path="/properties/:slug"
          element={
            <PublicLayout>
              <Suspense fallback={<PublicDetailFallback />}>
                <PropertyDetailPage />
              </Suspense>
            </PublicLayout>
          }
        />
        <Route
          path="/contact"
          element={
            <PublicLayout>
              <Suspense fallback={<PublicDetailFallback />}>
                <ContactPage />
              </Suspense>
            </PublicLayout>
          }
        />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route
          path="/admin"
          element={
            <AdminGuard>
              <AdminLayout>
                <Suspense fallback={<AdminRouteFallback />}>
                  <MasterDashboardPage />
                </Suspense>
              </AdminLayout>
            </AdminGuard>
          }
        />
        <Route
          path="/admin/properties"
          element={
            <AdminGuard>
              <AdminLayout>
                <Suspense fallback={<AdminRouteFallback />}>
                  <AdminPropertiesListPage />
                </Suspense>
              </AdminLayout>
            </AdminGuard>
          }
        />
        <Route
          path="/admin/properties/new"
          element={
            <AdminGuard>
              <AdminLayout>
                <Suspense fallback={<AdminRouteFallback />}>
                  <AdminPropertyCreatePage />
                </Suspense>
              </AdminLayout>
            </AdminGuard>
          }
        />
        <Route
          path="/admin/properties/:id/edit"
          element={
            <AdminGuard>
              <AdminLayout>
                <Suspense fallback={<AdminRouteFallback />}>
                  <AdminPropertyEditPage />
                </Suspense>
              </AdminLayout>
            </AdminGuard>
          }
        />
        <Route
          path="/admin/messages"
          element={
            <AdminGuard>
              <AdminLayout>
                <Suspense fallback={<AdminRouteFallback />}>
                  <AdminMessagesPage />
                </Suspense>
              </AdminLayout>
            </AdminGuard>
          }
        />
        <Route
          path="/admin/team"
          element={
            <AdminGuard>
              <AdminLayout>
                <Suspense fallback={<AdminRouteFallback />}>
                  <AdminTeamPage />
                </Suspense>
              </AdminLayout>
            </AdminGuard>
          }
        />
        <Route
          path="*"
          element={
            <PublicLayout>
              <NotFoundRoute />
            </PublicLayout>
          }
        />
      </Routes>
    </BrowserRouter>
  )
}
