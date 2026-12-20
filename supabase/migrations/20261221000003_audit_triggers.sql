-- Step 03: Immutable Postgres Audit Triggers

CREATE OR REPLACE FUNCTION public.record_admin_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_uid uuid;
  v_actor_name text;
  v_actor_email text;
  v_action text;
  v_entity_id uuid;
  v_entity_label text;
  v_before jsonb;
  v_after jsonb;
  v_changed_fields jsonb;
  v_diff jsonb;
BEGIN
  v_actor_uid := auth.uid();

  -- Skip logging anonymous public lead submissions on inquiries
  IF TG_TABLE_NAME = 'inquiries' AND TG_OP = 'INSERT' AND v_actor_uid IS NULL THEN
    RETURN NEW;
  END IF;

  -- Resolve actor details from admin_profiles (or auth.users / System fallback)
  IF v_actor_uid IS NOT NULL THEN
    SELECT ap.full_name, ap.email
    INTO v_actor_name, v_actor_email
    FROM public.admin_profiles ap
    WHERE ap.user_id = v_actor_uid
    LIMIT 1;

    IF v_actor_name IS NULL THEN
      SELECT COALESCE(u.email, 'Authenticated User'), COALESCE(u.email, 'unknown@local')
      INTO v_actor_name, v_actor_email
      FROM auth.users u
      WHERE u.id = v_actor_uid
      LIMIT 1;
    END IF;
  END IF;

  v_actor_name := COALESCE(v_actor_name, 'System');
  v_actor_email := COALESCE(v_actor_email, 'system@shraddha.local');

  -- Map table + operation to audit action
  IF TG_TABLE_NAME = 'property_media' THEN
    IF TG_OP = 'INSERT' THEN
      v_action := 'MEDIA_UPLOAD';
    ELSIF TG_OP = 'DELETE' THEN
      v_action := 'MEDIA_DELETE';
    ELSE
      v_action := 'UPDATE';
    END IF;
  ELSIF TG_TABLE_NAME = 'admin_profiles' THEN
    IF TG_OP = 'INSERT' THEN
      v_action := 'ADMIN_INVITE';
    ELSIF TG_OP = 'UPDATE' AND (
      OLD.is_active IS DISTINCT FROM NEW.is_active
      OR OLD.role IS DISTINCT FROM NEW.role
    ) THEN
      v_action := 'ADMIN_STATUS_CHANGE';
    ELSIF TG_OP = 'DELETE' THEN
      v_action := 'DELETE';
    ELSE
      v_action := 'UPDATE';
    END IF;
  ELSIF TG_TABLE_NAME = 'inquiries' THEN
    IF TG_OP = 'UPDATE' THEN
      v_action := 'INQUIRY_STATUS';
    ELSIF TG_OP = 'DELETE' THEN
      v_action := 'DELETE';
    ELSE
      v_action := 'CREATE';
    END IF;
  ELSE
    IF TG_OP = 'INSERT' THEN
      v_action := 'CREATE';
    ELSE
      v_action := TG_OP;
    END IF;
  END IF;

  -- Resolve entity_id, human-readable entity_label, and structured diff
  IF TG_OP = 'INSERT' THEN
    v_after := to_jsonb(NEW);
    v_entity_id := NEW.id;
    SELECT COALESCE(jsonb_agg(k ORDER BY k), '[]'::jsonb)
    INTO v_changed_fields
    FROM jsonb_object_keys(v_after) AS k;
    v_diff := jsonb_build_object(
      'before', NULL,
      'after', v_after,
      'changed_fields', v_changed_fields
    );
  ELSIF TG_OP = 'UPDATE' THEN
    v_before := to_jsonb(OLD);
    v_after := to_jsonb(NEW);
    v_entity_id := NEW.id;
    SELECT COALESCE(jsonb_agg(k ORDER BY k), '[]'::jsonb)
    INTO v_changed_fields
    FROM jsonb_object_keys(v_after) AS k
    WHERE (v_before -> k) IS DISTINCT FROM (v_after -> k);
    v_diff := jsonb_build_object(
      'before', v_before,
      'after', v_after,
      'changed_fields', v_changed_fields
    );
  ELSE
    v_before := to_jsonb(OLD);
    v_entity_id := OLD.id;
    v_diff := jsonb_build_object(
      'before', v_before,
      'after', NULL,
      'changed_fields', '[]'::jsonb
    );
  END IF;

  IF TG_TABLE_NAME = 'properties' THEN
    v_entity_label := COALESCE(
      CASE WHEN TG_OP = 'DELETE' THEN OLD.title ELSE NEW.title END,
      v_entity_id::text
    );
  ELSIF TG_TABLE_NAME = 'property_media' THEN
    v_entity_label := COALESCE(
      CASE WHEN TG_OP = 'DELETE' THEN COALESCE(OLD.caption, OLD.cloudinary_public_id) ELSE COALESCE(NEW.caption, NEW.cloudinary_public_id) END,
      v_entity_id::text
    );
  ELSIF TG_TABLE_NAME = 'admin_profiles' THEN
    v_entity_label := COALESCE(
      CASE WHEN TG_OP = 'DELETE' THEN OLD.full_name ELSE NEW.full_name END,
      v_entity_id::text
    );
  ELSIF TG_TABLE_NAME = 'inquiries' THEN
    v_entity_label := COALESCE(
      CASE WHEN TG_OP = 'DELETE' THEN OLD.client_name ELSE NEW.client_name END,
      v_entity_id::text
    );
  ELSE
    v_entity_label := v_entity_id::text;
  END IF;

  INSERT INTO public.admin_audit_logs (
    actor_user_id,
    actor_name,
    actor_email,
    action,
    entity_type,
    entity_id,
    entity_label,
    diff
  )
  VALUES (
    v_actor_uid,
    v_actor_name,
    v_actor_email,
    v_action,
    TG_TABLE_NAME,
    v_entity_id,
    v_entity_label,
    v_diff
  );

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.record_admin_audit() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_audit_properties
  AFTER INSERT OR UPDATE OR DELETE ON public.properties
  FOR EACH ROW
  EXECUTE FUNCTION public.record_admin_audit();

CREATE TRIGGER trg_audit_property_media
  AFTER INSERT OR UPDATE OR DELETE ON public.property_media
  FOR EACH ROW
  EXECUTE FUNCTION public.record_admin_audit();

CREATE TRIGGER trg_audit_admin_profiles
  AFTER INSERT OR UPDATE OR DELETE ON public.admin_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.record_admin_audit();

CREATE TRIGGER trg_audit_inquiries
  AFTER INSERT OR UPDATE OR DELETE ON public.inquiries
  FOR EACH ROW
  EXECUTE FUNCTION public.record_admin_audit();

-- Defense-in-depth immutability guard on admin_audit_logs
CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'admin_audit_logs is append-only and immutable (% is not permitted)', TG_OP;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_audit_log_mutation() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_admin_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.admin_audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_audit_log_mutation();
