import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { type AdminProfile, AuthContext } from '@/features/admin-auth/auth-context'
import { AdminTeamPage } from '@/features/admin-team/AdminTeamPage'

const PARTNER_LIST: AdminProfile[] = [
  {
    id: '22222222-2222-4222-8222-222222222201',
    user_id: '11111111-1111-4111-8111-111111111101',
    full_name: 'Naresh Kumar',
    email: 'nareshkumareldeco@gmail.com',
    phones: ['7838683434'],
    role: 'super_admin',
    is_active: true,
    created_by: null,
    created_at: '2026-12-20T00:00:00.000Z',
    updated_at: '2026-12-20T00:00:00.000Z',
  },
  {
    id: '22222222-2222-4222-8222-222222222204',
    user_id: '11111111-1111-4111-8111-111111111104',
    full_name: 'Associate Partner',
    email: 'associate@shraddha.test',
    phones: ['9811002233'],
    role: 'partner_admin',
    is_active: true,
    created_by: '22222222-2222-4222-8222-222222222201',
    created_at: '2026-12-21T00:00:00.000Z',
    updated_at: '2026-12-21T00:00:00.000Z',
  },
]

const mockFetchAdminProfiles = vi.fn<() => Promise<AdminProfile[]>>()

vi.mock('@/features/admin-team/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/admin-team/api')>()
  return {
    ...actual,
    fetchAdminProfiles: () => mockFetchAdminProfiles(),
  }
})

function renderTeamPage(currentAdmin: AdminProfile) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider
        value={{
          status: 'authenticated',
          session: null,
          profile: currentAdmin,
          authError: null,
          clearAuthError: vi.fn(),
          signOut: vi.fn(async () => Promise.resolve()),
          refreshProfile: vi.fn(async () => Promise.resolve()),
        }}
      >
        <AdminTeamPage />
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

describe('AdminTeamPage RBAC UI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockFetchAdminProfiles.mockResolvedValue(PARTNER_LIST)
  })

  it('renders read-only partner directory for partner_admin with no management controls', async () => {
    const partnerAdmin = PARTNER_LIST[1]
    if (!partnerAdmin) throw new Error('Missing fixture')

    renderTeamPage(partnerAdmin)

    await waitFor(() => {
      expect(screen.getByTestId('admin-row-nareshkumareldeco@gmail.com')).toBeInTheDocument()
    })

    expect(screen.getByText(/read-only partner directory/i)).toBeInTheDocument()
    expect(screen.queryByTestId('add-admin-button')).not.toBeInTheDocument()
    expect(screen.queryByTestId('edit-admin-nareshkumareldeco@gmail.com')).not.toBeInTheDocument()
    expect(
      screen.queryByTestId('toggle-active-nareshkumareldeco@gmail.com'),
    ).not.toBeInTheDocument()
  })

  it('renders management controls for super_admin and disables self-deactivation', async () => {
    const superAdmin = PARTNER_LIST[0]
    if (!superAdmin) throw new Error('Missing fixture')

    renderTeamPage(superAdmin)

    await waitFor(() => {
      expect(screen.getByTestId('admin-row-associate@shraddha.test')).toBeInTheDocument()
    })

    expect(screen.getByTestId('add-admin-button')).toBeInTheDocument()
    expect(screen.getByTestId('edit-admin-associate@shraddha.test')).toBeInTheDocument()
    expect(screen.getByTestId('toggle-active-associate@shraddha.test')).not.toBeDisabled()
    expect(screen.getByTestId('toggle-active-nareshkumareldeco@gmail.com')).toBeDisabled()
  })
})
