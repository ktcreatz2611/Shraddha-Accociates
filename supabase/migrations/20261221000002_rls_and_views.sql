-- Step 03: Security Helper Functions, Public Partner Contacts View & Forced Strict RLS

-- SECURITY DEFINER helpers with explicit search_path = public
CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles
    WHERE user_id = auth.uid()
      AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles
    WHERE user_id = auth.uid()
      AND is_active = true
      AND role = 'super_admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.current_admin_profile_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id
  FROM public.admin_profiles
  WHERE user_id = auth.uid()
    AND is_active = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.is_active_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_super_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_admin_profile_id() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_active_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_admin_profile_id() TO authenticated;

-- Safe public view exposing ONLY active partner contact details (never admin_profiles directly to anon)
CREATE OR REPLACE VIEW public.public_partner_contacts AS
SELECT
  id,
  full_name,
  phones,
  email
FROM public.admin_profiles
WHERE is_active = true;

REVOKE ALL ON public.public_partner_contacts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_partner_contacts TO anon, authenticated;

-- Enable and FORCE RLS on ALL 6 tables (deny by default)
ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_profiles FORCE ROW LEVEL SECURITY;

ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties FORCE ROW LEVEL SECURITY;

ALTER TABLE public.property_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_media FORCE ROW LEVEL SECURITY;

ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries FORCE ROW LEVEL SECURITY;

ALTER TABLE public.property_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_alerts FORCE ROW LEVEL SECURITY;

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs FORCE ROW LEVEL SECURITY;

-- Reset explicit table grants before applying least-privilege grants
REVOKE ALL ON public.admin_profiles FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.properties FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.property_media FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.inquiries FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.property_alerts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.admin_audit_logs FROM PUBLIC, anon, authenticated;

-- 1. admin_profiles: active admins SELECT; only active super_admin INSERT/UPDATE
GRANT SELECT, INSERT, UPDATE ON public.admin_profiles TO authenticated;

CREATE POLICY admin_profiles_select_active_admin
  ON public.admin_profiles
  FOR SELECT
  TO authenticated
  USING (public.is_active_admin());

CREATE POLICY admin_profiles_insert_super_admin
  ON public.admin_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_super_admin());

CREATE POLICY admin_profiles_update_super_admin
  ON public.admin_profiles
  FOR UPDATE
  TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- 2. properties: anon SELECT published only; active admins full CRUD
GRANT SELECT ON public.properties TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.properties TO authenticated;

CREATE POLICY properties_select_anon_published
  ON public.properties
  FOR SELECT
  TO anon
  USING (status <> 'draft');

CREATE POLICY properties_select_authenticated
  ON public.properties
  FOR SELECT
  TO authenticated
  USING (status <> 'draft' OR public.is_active_admin());

CREATE POLICY properties_insert_active_admin
  ON public.properties
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_admin());

CREATE POLICY properties_update_active_admin
  ON public.properties
  FOR UPDATE
  TO authenticated
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

CREATE POLICY properties_delete_active_admin
  ON public.properties
  FOR DELETE
  TO authenticated
  USING (public.is_active_admin());

-- 3. property_media: anon SELECT media for published listings only; active admins full CRUD
GRANT SELECT ON public.property_media TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.property_media TO authenticated;

CREATE POLICY property_media_select_anon_published
  ON public.property_media
  FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1
      FROM public.properties p
      WHERE p.id = property_id
        AND p.status <> 'draft'
    )
  );

CREATE POLICY property_media_select_authenticated
  ON public.property_media
  FOR SELECT
  TO authenticated
  USING (
    public.is_active_admin()
    OR EXISTS (
      SELECT 1
      FROM public.properties p
      WHERE p.id = property_id
        AND p.status <> 'draft'
    )
  );

CREATE POLICY property_media_insert_active_admin
  ON public.property_media
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_admin());

CREATE POLICY property_media_update_active_admin
  ON public.property_media
  FOR UPDATE
  TO authenticated
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

CREATE POLICY property_media_delete_active_admin
  ON public.property_media
  FOR DELETE
  TO authenticated
  USING (public.is_active_admin());

-- 4. inquiries: anon INSERT only; active admins SELECT/INSERT/UPDATE/DELETE
GRANT INSERT ON public.inquiries TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.inquiries TO authenticated;

CREATE POLICY inquiries_insert_anon_public
  ON public.inquiries
  FOR INSERT
  TO anon
  WITH CHECK (
    status = 'new'
    AND sla_escalated_at IS NULL
    AND internal_notes IS NULL
  );

CREATE POLICY inquiries_insert_authenticated
  ON public.inquiries
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_active_admin()
    OR (
      status = 'new'
      AND sla_escalated_at IS NULL
      AND internal_notes IS NULL
    )
  );

CREATE POLICY inquiries_select_active_admin
  ON public.inquiries
  FOR SELECT
  TO authenticated
  USING (public.is_active_admin());

CREATE POLICY inquiries_update_active_admin
  ON public.inquiries
  FOR UPDATE
  TO authenticated
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

CREATE POLICY inquiries_delete_active_admin
  ON public.inquiries
  FOR DELETE
  TO authenticated
  USING (public.is_active_admin());

-- 5. property_alerts: anon INSERT only; active admins SELECT/INSERT/UPDATE/DELETE
GRANT INSERT ON public.property_alerts TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.property_alerts TO authenticated;

CREATE POLICY property_alerts_insert_anon_public
  ON public.property_alerts
  FOR INSERT
  TO anon
  WITH CHECK (is_active = true);

CREATE POLICY property_alerts_insert_authenticated
  ON public.property_alerts
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_admin() OR is_active = true);

CREATE POLICY property_alerts_select_active_admin
  ON public.property_alerts
  FOR SELECT
  TO authenticated
  USING (public.is_active_admin());

CREATE POLICY property_alerts_update_active_admin
  ON public.property_alerts
  FOR UPDATE
  TO authenticated
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

CREATE POLICY property_alerts_delete_active_admin
  ON public.property_alerts
  FOR DELETE
  TO authenticated
  USING (public.is_active_admin());

-- 6. admin_audit_logs: active admins SELECT ONLY; all writes/mutations denied for anon & authenticated
GRANT SELECT ON public.admin_audit_logs TO authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.admin_audit_logs FROM anon, authenticated;

CREATE POLICY admin_audit_logs_select_active_admin
  ON public.admin_audit_logs
  FOR SELECT
  TO authenticated
  USING (public.is_active_admin());
