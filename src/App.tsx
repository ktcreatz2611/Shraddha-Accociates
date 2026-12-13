import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'

/**
 * Router shell — Step 1 scaffold.
 *
 * Rules enforced:
 *  • "Nothing Mocked in Navigation" — only real, tested routes appear in <nav>.
 *    All future routes are added in their respective steps and linked only
 *    once their tests pass.
 *  • The placeholder home page carries a data-testid so smoke tests can target it.
 */
function HomePage() {
  return (
    <main
      data-testid="home-page"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        fontFamily: 'system-ui, sans-serif',
        gap: '1rem',
        textAlign: 'center',
        padding: '2rem',
      }}
    >
      <h1 style={{ fontSize: '2rem', margin: 0 }}>Shraddha Associates</h1>
      <p style={{ color: '#555', margin: 0 }}>Greater Noida Real Estate — Coming Soon</p>
    </main>
  )
}

function NotFoundPage() {
  return (
    <main
      data-testid="not-found-page"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        fontFamily: 'system-ui, sans-serif',
        gap: '1rem',
        textAlign: 'center',
        padding: '2rem',
      }}
    >
      <h1 style={{ fontSize: '2rem', margin: 0 }}>404 — Page Not Found</h1>
      <Link to="/" style={{ color: '#D96B27' }}>
        Return home
      </Link>
    </main>
  )
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}
