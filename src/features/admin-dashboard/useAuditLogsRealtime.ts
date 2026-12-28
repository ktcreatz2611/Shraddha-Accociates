import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'

import {
  ADMIN_DASHBOARD_AUDIT_KEY,
  ADMIN_DASHBOARD_HEALTH_KEY,
  ADMIN_DASHBOARD_KPIS_KEY,
} from '@/features/admin-dashboard/api'
import { getSupabaseClient } from '@/lib/supabase'

/**
 * Subscribes active admins to Realtime `INSERT` events on `public.admin_audit_logs`
 * and cleanly unsubscribes via `supabase.removeChannel()` on unmount.
 */
export function useAuditLogsRealtime(enabled: boolean): void {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!enabled) return

    const supabase = getSupabaseClient()
    const channel = supabase
      .channel('admin-audit-logs-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'admin_audit_logs' },
        () => {
          void queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_AUDIT_KEY })
          void queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_KPIS_KEY })
          void queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_HEALTH_KEY })
        },
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [enabled, queryClient])
}
