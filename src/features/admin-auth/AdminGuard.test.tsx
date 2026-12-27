import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AdminGuard } from '@/features/admin-auth/AdminGuard'
import { AuthProvider } from '@/features/admin-auth/AuthProvider'
import { ACCOUNT_INACTIVE_MESSAGE } from '@/features/admin-auth/schemas'
import { ThemeProvider } from '@/lib/theme'

const mockSignOut = vi.fn<() => Promise<{ error: null }>>()
const mockGetSession = vi.fn()
const mockOnAuthStateChange = vi.fn()
const mockMaybeSingle = vi.fn()

vi.mock('@/lib/supabase', () => ({
  getSupabaseClient: () => ({
    auth: {
      getSession: mockGetSession,
      onAuthStateChange: mockOnAuthStateChange,
      signOut: mockSignOut,
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: mockMaybeSingle,
        }),
      }),
    }),
  }),
}))

function LoginStub() {
  const location = useLocation()
  const state = location.state as { from?: string } | null
  return (
    <div data-testid="login-stub">
      <span>Login Page</span>
      <span data-testid="return-path">{state?.from ?? 'none'}</span>
    </div>
  )
}

function renderWithGuard(initialPath: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialPath]}>
            <Routes>
              <Route path="/admin/login" element={<LoginStub />} />
              <Route
                path="/admin/*"
                element={
                  <AdminGuard>
                    <div data-testid="protected-content">Secret Admin Workspace</div>
                  </AdminGuard>
                }
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>,
  )
}

describe('AdminGuard & AuthProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockSignOut.mockResolvedValue({ error: null })
    mockOnAuthStateChange.mockReturnValue({
      data: {
        subscription: {
          unsubscribe: vi.fn(),
        },
      },
    })
  })

  it('redirects unauthenticated users to /admin/login and preserves the return path', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null }, error: null })

    renderWithGuard('/admin/team?filter=active')

    await waitFor(() => {
      expect(screen.getByTestId('login-stub')).toBeInTheDocument()
    })
    expect(screen.getByTestId('return-path')).toHaveTextContent('/admin/team?filter=active')
    expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument()
  })

  it('immediately signs out deactivated admins and redirects them to /admin/login', async () => {
    mockGetSession.mockResolvedValue({
      data: { session: { user: { id: 'user-deact' }, access_token: 'tok' } },
      error: null,
    })
    mockMaybeSingle.mockResolvedValue({
      data: {
        id: 'prof-1',
        user_id: 'user-deact',
        full_name: 'Former Partner',
        email: 'former@shraddha.test',
        phones: ['9999000000'],
        role: 'partner_admin',
        is_active: false,
        created_by: null,
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
      error: null,
    })

    renderWithGuard('/admin/team')

    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalledTimes(1)
    })
    await waitFor(() => {
      expect(screen.getByTestId('login-stub')).toBeInTheDocument()
    })
    expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument()
    expect(ACCOUNT_INACTIVE_MESSAGE).toContain('Account inactive or unauthorized')
  })

  it('immediately signs out authenticated users with no admin_profiles row', async () => {
    mockGetSession.mockResolvedValue({
      data: { session: { user: { id: 'user-stranger' }, access_token: 'tok' } },
      error: null,
    })
    mockMaybeSingle.mockResolvedValue({ data: null, error: null })

    renderWithGuard('/admin')

    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalledTimes(1)
    })
    await waitFor(() => {
      expect(screen.getByTestId('login-stub')).toBeInTheDocument()
    })
  })

  it('renders protected children for an active authenticated admin', async () => {
    mockGetSession.mockResolvedValue({
      data: { session: { user: { id: 'user-active' }, access_token: 'tok' } },
      error: null,
    })
    mockMaybeSingle.mockResolvedValue({
      data: {
        id: 'prof-active',
        user_id: 'user-active',
        full_name: 'Naresh Kumar',
        email: 'nareshkumareldeco@gmail.com',
        phones: ['7838683434'],
        role: 'super_admin',
        is_active: true,
        created_by: null,
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
      error: null,
    })

    renderWithGuard('/admin/team')

    await waitFor(() => {
      expect(screen.getByTestId('protected-content')).toBeInTheDocument()
    })
    expect(mockSignOut).not.toHaveBeenCalled()
  })
})
