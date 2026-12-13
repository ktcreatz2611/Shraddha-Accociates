import { BrowserRouter, Routes, Route } from 'react-router-dom'

/**
 * Router shell — Step 1 scaffold.
 *
 * Rules enforced:
 *  • "Nothing Mocked in Navigation" — only real, tested routes appear in <nav>.
 *    All future routes are added in their respective steps and linked only
 *    once their tests pass.
 */
function HomeRoute() {
  return (
    <main data-testid="home-route" style={{ minHeight: '100vh', padding: '2rem' }}>
      <h1>Home — Shraddha Associates</h1>
      <p>Public 3D real estate showcase</p>
    </main>
  )
}

function PropertiesRoute() {
  return (
    <main data-testid="properties-route" style={{ minHeight: '100vh', padding: '2rem' }}>
      <h1>Properties — Shraddha Associates</h1>
      <p>Residential, Commercial & Industrial listings</p>
    </main>
  )
}

function PropertyDetailRoute() {
  return (
    <main data-testid="property-detail-route" style={{ minHeight: '100vh', padding: '2rem' }}>
      <h1>Property Detail — Shraddha Associates</h1>
      <p>Interactive 3D floorplan, gallery, calculators</p>
    </main>
  )
}

function ContactRoute() {
  return (
    <main data-testid="contact-route" style={{ minHeight: '100vh', padding: '2rem' }}>
      <h1>Contact — Shraddha Associates</h1>
      <p>Get in touch with our Greater Noida office</p>
    </main>
  )
}

function AdminLoginRoute() {
  return (
    <main data-testid="admin-login-route" style={{ minHeight: '100vh', padding: '2rem' }}>
      <h1>Admin Login — Shraddha Associates</h1>
      <p>Multi-admin partner portal</p>
    </main>
  )
}

function AdminRoute() {
  return (
    <main data-testid="admin-route" style={{ minHeight: '100vh', padding: '2rem' }}>
      <h1>Admin Dashboard — Shraddha Associates</h1>
      <p>Properties, media, inquiries, team management</p>
    </main>
  )
}

function NotFoundRoute() {
  return (
    <main data-testid="not-found-route" style={{ minHeight: '100vh', padding: '2rem' }}>
      <h1>404 — Page Not Found</h1>
      <p>The page you requested does not exist.</p>
    </main>
  )
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomeRoute />} />
        <Route path="/properties" element={<PropertiesRoute />} />
        <Route path="/properties/:slug" element={<PropertyDetailRoute />} />
        <Route path="/contact" element={<ContactRoute />} />
        <Route path="/admin/login" element={<AdminLoginRoute />} />
        <Route path="/admin" element={<AdminRoute />} />
        <Route path="*" element={<NotFoundRoute />} />
      </Routes>
    </BrowserRouter>
  )
}
