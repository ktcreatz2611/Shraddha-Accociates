import type { AdminProfile } from '@/features/admin-auth/auth-context'
import type { CreateAdminInput, UpdateAdminInput } from '@/features/admin-auth/schemas'

export type ManageAdminPayload =
  | ({ action: 'create_admin' } & CreateAdminInput)
  | ({ action: 'update_admin' } & UpdateAdminInput)
  | { action: 'toggle_active'; id: string; is_active: boolean }

export interface ManageAdminResponse {
  admin: AdminProfile
}
