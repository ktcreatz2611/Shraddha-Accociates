import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'

import { PublicLayout } from '@/components/layout/PublicLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { HomePage } from '@/features/home/HomePage'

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

function PropertiesRoute() {
  return (
    <StyledPlaceholder
      testId="properties-route"
      badge="Catalog Coming Soon"
      heading="Properties — Shraddha Associates"
      description="Verified residential, commercial, and industrial listings across Greater Noida will appear here once database connectivity and media pipelines are enabled."
    />
  )
}

function PropertyDetailRoute() {
  return (
    <StyledPlaceholder
      testId="property-detail-route"
      badge="3D Unit Explorer"
      heading="Property Detail — Shraddha Associates"
      description="Interactive floor plates, 360° panoramas, EMI calculators, and downloadable brochures will be available on each verified listing."
      backLabel="Back to Properties"
      backTo="/properties"
    />
  )
}

function ContactRoute() {
  return (
    <StyledPlaceholder
      testId="contact-route"
      badge="Partner Consultation"
      heading="Contact — Shraddha Associates"
      description="Visit us at Office No. 216, 2nd Floor, MSX Tower-2, Alpha-1, Greater Noida, or reach Naresh Kumar (7838683434), Sanjay Singh (9899009222 / 9899668626), or Rahul Kumar (7903450833)."
    />
  )
}

function AdminLoginRoute() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <StyledPlaceholder
        testId="admin-login-route"
        badge="Partner Portal"
        heading="Admin Login — Shraddha Associates"
        description="Authenticated multi-admin partner sign-in will be enabled once Supabase Auth and strict RLS policies are configured."
      />
    </div>
  )
}

function AdminRoute() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <StyledPlaceholder
        testId="admin-route"
        badge="Partner Portal"
        heading="Admin Dashboard — Shraddha Associates"
        description="Protected partner workspace for listing management, media uploads, lead routing, and immutable audit logs."
      />
    </div>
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
              <PropertiesRoute />
            </PublicLayout>
          }
        />
        <Route
          path="/properties/:slug"
          element={
            <PublicLayout>
              <PropertyDetailRoute />
            </PublicLayout>
          }
        />
        <Route
          path="/contact"
          element={
            <PublicLayout>
              <ContactRoute />
            </PublicLayout>
          }
        />
        <Route path="/admin/login" element={<AdminLoginRoute />} />
        <Route path="/admin" element={<AdminRoute />} />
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
