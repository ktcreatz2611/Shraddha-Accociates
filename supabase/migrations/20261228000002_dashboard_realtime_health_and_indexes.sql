-- Step 08: Realtime publication for admin_audit_logs, Free-Tier Health RPC, and alert/SLA indexes

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_publication
    WHERE pubname = 'supabase_realtime'
  ) THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'admin_audit_logs'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_audit_logs;
    END IF;
  END IF;
END;
$$;

-- Security-definer health stats RPC gated strictly to active admins.
-- Avoids exposing pg_database_size() or system catalogs to anon.
CREATE OR REPLACE FUNCTION public.get_free_tier_health()
RETURNS TABLE (
  properties_count bigint,
  property_media_count bigint,
  inquiries_count bigint,
  property_alerts_count bigint,
  admin_profiles_count bigint,
  admin_audit_logs_count bigint,
  db_size_bytes bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_active_admin() THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    (SELECT count(*) FROM public.properties)::bigint AS properties_count,
    (SELECT count(*) FROM public.property_media)::bigint AS property_media_count,
    (SELECT count(*) FROM public.inquiries)::bigint AS inquiries_count,
    (SELECT count(*) FROM public.property_alerts)::bigint AS property_alerts_count,
    (SELECT count(*) FROM public.admin_profiles)::bigint AS admin_profiles_count,
    (SELECT count(*) FROM public.admin_audit_logs)::bigint AS admin_audit_logs_count,
    pg_database_size(current_database())::bigint AS db_size_bytes;
END;
$$;

REVOKE ALL ON FUNCTION public.get_free_tier_health() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_free_tier_health() TO authenticated;

-- Fast alert matching for published properties
CREATE INDEX IF NOT EXISTS idx_property_alerts_match
  ON public.property_alerts (is_active, category, transaction_type);

-- Fast rolling-window rate-limit lookups by normalized client email (Guardrail #3)
CREATE INDEX IF NOT EXISTS idx_property_alerts_email_created_at
  ON public.property_alerts (lower(client_email), created_at DESC);

-- Fast daily SLA escalation scan for uncontacted new inquiries
CREATE INDEX IF NOT EXISTS idx_inquiries_sla_scan
  ON public.inquiries (status, sla_escalated_at, created_at);
