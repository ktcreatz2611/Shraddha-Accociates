import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'

import {
  ADMIN_INQUIRIES_QUERY_KEY,
  ADMIN_NEW_INQUIRY_COUNT_KEY,
} from '@/features/admin-messages/api'
import { getSupabaseClient } from '@/lib/supabase'

/**
 * Subscribes authenticated admins to live Postgres changes on `public.inquiries`
 * and invalidates both the `/admin/messages` list and sidebar unread-count badge.
 * Always calls `supabase.removeChannel(channel)` cleanly on unmount or sign-out.
 */
export function useInquiriesRealtime(enabled: boolean): void {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!enabled) return

    const supabase = getSupabaseClient()
    const channel = supabase
      .channel('admin-inquiries-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'inquiries' },
        () => {
          void queryClient.invalidateQueries({ queryKey: ADMIN_INQUIRIES_QUERY_KEY })
          void queryClient.invalidateQueries({ queryKey: ADMIN_NEW_INQUIRY_COUNT_KEY })
        },
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [enabled, queryClient])
}
