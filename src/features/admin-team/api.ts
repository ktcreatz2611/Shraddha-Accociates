import { FunctionsHttpError } from '@supabase/supabase-js'

import type { AdminProfile } from '@/features/admin-auth/auth-context'
import { adminRoleSchema } from '@/features/admin-auth/schemas'
import type { ManageAdminPayload, ManageAdminResponse } from '@/features/admin-team/types'
import { getSupabaseClient } from '@/lib/supabase'

export const ADMIN_PROFILES_QUERY_KEY = ['admin-profiles'] as const

/**
 * Fetches all `admin_profiles` ordered by creation date for authenticated active admins.
 */
export async function fetchAdminProfiles(): Promise<AdminProfile[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('admin_profiles')
    .select(
      'id, user_id, full_name, email, phones, role, is_active, created_by, created_at, updated_at',
    )
    .order('created_at', { ascending: true })

  if (error) {
    throw new Error(error.message || 'Failed to load partner team directory.')
  }

  return data.map((row) => {
    const parsed = adminRoleSchema.safeParse(row.role)
    return {
      ...row,
      role: parsed.success ? parsed.data : 'partner_admin',
    }
  })
}

async function extractFunctionErrorMessage(error: unknown): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    const response = error.context as Response | undefined
    if (response) {
      try {
        const body = (await response.json()) as { error?: unknown }
        if (typeof body.error === 'string' && body.error.trim().length > 0) {
          return body.error
        }
      } catch {
        // Response body was not JSON; fall through to default error message.
      }
    }
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message
  }
  return 'Request failed. Please try again.'
}

/**
 * Invokes the `manage-admin` Supabase Edge Function using the current admin's JWT.
 */
export async function invokeManageAdmin(payload: ManageAdminPayload): Promise<AdminProfile> {
  const supabase = getSupabaseClient()
  const invokeResult = await supabase.functions.invoke<ManageAdminResponse>('manage-admin', {
    body: payload,
  })

  const invokeError: unknown = invokeResult.error
  if (invokeError) {
    const message = await extractFunctionErrorMessage(invokeError)
    throw new Error(message)
  }

  if (!invokeResult.data?.admin) {
    throw new Error('Unexpected response from server while updating partner account.')
  }

  return invokeResult.data.admin
}
