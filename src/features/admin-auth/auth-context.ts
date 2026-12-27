import type { Session } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'

import type { AdminRole } from '@/features/admin-auth/schemas'

export interface AdminProfile {
  id: string
  user_id: string
  full_name: string
  email: string
  phones: string[]
  role: AdminRole
  is_active: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

export interface AuthContextValue {
  status: AuthStatus
  session: Session | null
  profile: AdminProfile | null
  authError: string | null
  clearAuthError: () => void
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)

/**
 * Returns the current admin authentication state and actions.
 */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
