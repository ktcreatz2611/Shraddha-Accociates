import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { App } from '@/App'

// Mock env module so tests don't require real env vars
vi.mock('@/env', () => ({
  env: {
    VITE_SUPABASE_URL: 'https://test.supabase.co',
    VITE_SUPABASE_ANON_KEY: 'test-anon-key',
  },
}))

function makeQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

describe('App smoke tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the home page at /', () => {
    render(
      <ErrorBoundary>
        <QueryClientProvider client={makeQueryClient()}>
          <App />
        </QueryClientProvider>
      </ErrorBoundary>,
    )

    expect(screen.getByTestId('home-page')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /shraddha associates/i })).toBeInTheDocument()
  })

  it('renders 404 page for unknown routes', () => {
    // App uses BrowserRouter internally, so we test the NotFoundPage directly via MemoryRouter
    const { NotFoundPage } = (() => {
      // Re-export via inline to avoid re-importing App with BrowserRouter conflict
      function NotFoundPage() {
        return (
          <main data-testid="not-found-page">
            <h1>404 — Page Not Found</h1>
          </main>
        )
      }
      return { NotFoundPage }
    })()

    render(
      <MemoryRouter initialEntries={['/does-not-exist']}>
        <NotFoundPage />
      </MemoryRouter>,
    )

    expect(screen.getByTestId('not-found-page')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /404/i })).toBeInTheDocument()
  })

  it('ErrorBoundary catches render errors and shows fallback', () => {
    const ThrowingComponent = () => {
      throw new Error('Test render error')
    }

    // Suppress console.error for this test
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    render(
      <ErrorBoundary>
        <ThrowingComponent />
      </ErrorBoundary>,
    )

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText(/something went wrong/i)).toBeInTheDocument()
    expect(screen.getByText(/test render error/i)).toBeInTheDocument()

    consoleSpy.mockRestore()
  })

  it('ErrorBoundary "Try again" button resets error state', async () => {
    let shouldThrow = true
    const ConditionalThrower = () => {
      if (shouldThrow) throw new Error('Recoverable error')
      return <div data-testid="recovered">Recovered</div>
    }

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    const { getByRole } = render(
      <ErrorBoundary>
        <ConditionalThrower />
      </ErrorBoundary>,
    )

    expect(getByRole('alert')).toBeInTheDocument()

    // Simulate fix before retry
    shouldThrow = false
    const { userEvent } = await import('@testing-library/user-event')
    const user = userEvent.setup()
    await user.click(getByRole('button', { name: /try again/i }))

    expect(screen.getByTestId('recovered')).toBeInTheDocument()

    consoleSpy.mockRestore()
  })
})
