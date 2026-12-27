import type { Session } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'

import {
  type AdminProfile,
  AuthContext,
  type AuthStatus,
} from '@/features/admin-auth/auth-context'
import { ACCOUNT_INACTIVE_MESSAGE, adminRoleSchema } from '@/features/admin-auth/schemas'
import { logError } from '@/lib/logger'
import { getSupabaseClient } from '@/lib/supabase'

interface AuthProviderProps {
  children: ReactNode
}

function mapAdminProfileRow(row: {
  id: string
  user_id: string
  full_name: string
  email: string
  phones: string[]
  role: string
  is_active: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}): AdminProfile | null {
  const parsedRole = adminRoleSchema.safeParse(row.role)
  if (!parsedRole.success) return null
  return {
    ...row,
    role: parsedRole.data,
  }
}

/**
 * Manages Supabase Auth session state, verifies active `admin_profiles` membership,
 * and immediately signs out inactive or unauthorized accounts.
 */
export function AuthProvider({ children }: AuthProviderProps) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<AdminProfile | null>(null)
  const [authError, setAuthError] = useState<string | null>(null)
  const [sessionReady, setSessionReady] = useState(false)
  const [profileLoading, setProfileLoading] = useState(false)
  const requestIdRef = useRef(0)

  const clearAuthError = useCallback(() => {
    setAuthError(null)
  }, [])

  const forceSignOutWithMessage = useCallback(
    async (message: string) => {
      try {
        const supabase = getSupabaseClient()
        await supabase.auth.signOut()
      } catch (err) {
        logError(err, 'AuthProvider.forceSignOut')
      } finally {
        queryClient.clear()
        setSession(null)
        setProfile(null)
        setProfileLoading(false)
        setAuthError(message)
      }
    },
    [queryClient],
  )

  const verifyAndLoadProfile = useCallback(
    async (userId: string) => {
      const requestId = ++requestIdRef.current
      setProfileLoading(true)

      try {
        const supabase = getSupabaseClient()
        const { data, error } = await supabase
          .from('admin_profiles')
          .select(
            'id, user_id, full_name, email, phones, role, is_active, created_by, created_at, updated_at',
          )
          .eq('user_id', userId)
          .maybeSingle()

        if (requestId !== requestIdRef.current) return

        if (error) {
          logError(error, 'AuthProvider.loadAdminProfile')
          await forceSignOutWithMessage(
            'Unable to verify your partner account right now. Please try again.',
          )
          return
        }

        if (!data?.is_active) {
          await forceSignOutWithMessage(ACCOUNT_INACTIVE_MESSAGE)
          return
        }

        const mapped = mapAdminProfileRow(data)
        if (!mapped) {
          await forceSignOutWithMessage(ACCOUNT_INACTIVE_MESSAGE)
          return
        }

        setAuthError(null)
        setProfile(mapped)
        setProfileLoading(false)
      } catch (err) {
        if (requestId !== requestIdRef.current) return
        logError(err, 'AuthProvider.verifyAndLoadProfile')
        await forceSignOutWithMessage(
          'Unable to verify your partner account right now. Please try again.',
        )
      }
    },
    [forceSignOutWithMessage],
  )

  // Subscribe to Supabase Auth session changes (never query DB inside callback directly).
  useEffect(() => {
    let active = true
    let unsubscribe: (() => void) | null = null

    try {
      const supabase = getSupabaseClient()

      const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
        if (!active) return
        setSession(nextSession)
        if (!nextSession) {
          requestIdRef.current += 1
          setProfile(null)
          setProfileLoading(false)
        } else {
          setProfileLoading(true)
        }
        setSessionReady(true)
      })
      unsubscribe = () => {
        authListener.subscription.unsubscribe()
      }

      void supabase.auth
        .getSession()
        .then(({ data, error }) => {
          if (!active) return
          if (error) {
            logError(error, 'AuthProvider.getSession')
            setSession(null)
            setProfile(null)
          } else {
            setSession(data.session)
            if (data.session) {
              setProfileLoading(true)
            }
          }
          setSessionReady(true)
        })
        .catch((err: unknown) => {
          if (!active) return
          logError(err, 'AuthProvider.getSession')
          setSession(null)
          setProfile(null)
          setSessionReady(true)
        })
    } catch (err) {
      logError(err, 'AuthProvider.init')
      setSessionReady(true)
    }

    return () => {
      active = false
      if (unsubscribe) unsubscribe()
    }
  }, [])

  // Load and validate admin_profiles row whenever the signed-in user changes.
  const activeUserId = session?.user.id ?? null
  useEffect(() => {
    if (!sessionReady) return
    if (!activeUserId) {
      setProfile(null)
      setProfileLoading(false)
      return
    }
    void verifyAndLoadProfile(activeUserId)
  }, [activeUserId, sessionReady, verifyAndLoadProfile])

  const signOut = useCallback(async () => {
    requestIdRef.current += 1
    try {
      const supabase = getSupabaseClient()
      await supabase.auth.signOut()
    } catch (err) {
      logError(err, 'AuthProvider.signOut')
    } finally {
      queryClient.clear()
      setSession(null)
      setProfile(null)
      setAuthError(null)
      setProfileLoading(false)
    }
  }, [queryClient])

  const refreshProfile = useCallback(async () => {
    if (!activeUserId) return
    await verifyAndLoadProfile(activeUserId)
  }, [activeUserId, verifyAndLoadProfile])

  let status: AuthStatus = 'unauthenticated'
  if (!sessionReady || profileLoading) {
    status = 'loading'
  } else if (session && profile?.is_active) {
    status = 'authenticated'
  }

  return (
    <AuthContext.Provider
      value={{
        status,
        session,
        profile,
        authError,
        clearAuthError,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
