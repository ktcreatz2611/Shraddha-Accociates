-- Step 03: Core Database Schema, Indexes, Updated-At Triggers & Last Super-Admin Guard

CREATE TABLE public.admin_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  phones text[] NOT NULL DEFAULT '{}',
  role text NOT NULL CHECK (role IN ('super_admin', 'partner_admin')),
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  transaction_type text NOT NULL CHECK (transaction_type IN ('sale', 'purchase', 'rent')),
  category text NOT NULL CHECK (category IN ('residential', 'commercial', 'industrial')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'available', 'reserved', 'sold', 'rented')),
  price_inr bigint NOT NULL CHECK (price_inr >= 0),
  area_sqft numeric NOT NULL CHECK (area_sqft > 0),
  bedrooms int CHECK (bedrooms IS NULL OR bedrooms >= 0),
  bathrooms int CHECK (bathrooms IS NULL OR bathrooms >= 0),
  floor_number int,
  total_floors int CHECK (total_floors IS NULL OR total_floors >= 0),
  facing text,
  sector_location text NOT NULL,
  address text NOT NULL,
  amenities text[] NOT NULL DEFAULT '{}',
  description text NOT NULL DEFAULT '',
  three_d_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  assigned_partner_id uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  is_stale_flagged boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.property_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  media_type text NOT NULL CHECK (media_type IN ('photo', 'floor_plan', 'panorama_360')),
  cloudinary_public_id text NOT NULL,
  secure_url text NOT NULL,
  caption text,
  sort_order int NOT NULL DEFAULT 0,
  is_cover boolean NOT NULL DEFAULT false,
  uploaded_by uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid REFERENCES public.properties(id) ON DELETE SET NULL,
  client_name text NOT NULL,
  client_phone text NOT NULL,
  client_email text,
  inquiry_type text NOT NULL CHECK (inquiry_type IN ('callback', 'site_visit', 'brochure', 'general')),
  preferred_visit_at timestamptz,
  message text,
  assigned_partner_id uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'visit_scheduled', 'closed')),
  sla_escalated_at timestamptz,
  internal_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.property_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_name text NOT NULL,
  client_email text NOT NULL,
  client_phone text,
  category text CHECK (category IS NULL OR category IN ('residential', 'commercial', 'industrial')),
  transaction_type text CHECK (transaction_type IS NULL OR transaction_type IN ('sale', 'purchase', 'rent')),
  max_price_inr bigint CHECK (max_price_inr IS NULL OR max_price_inr >= 0),
  min_bedrooms int CHECK (min_bedrooms IS NULL OR min_bedrooms >= 0),
  sector_location text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- entity_id is intentionally a plain uuid (no FK) so audit rows survive entity deletion and CASCADE deletes.
CREATE TABLE public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid,
  actor_name text NOT NULL,
  actor_email text NOT NULL,
  action text NOT NULL CHECK (
    action IN (
      'CREATE',
      'UPDATE',
      'DELETE',
      'MEDIA_UPLOAD',
      'MEDIA_DELETE',
      'ADMIN_INVITE',
      'ADMIN_STATUS_CHANGE',
      'INQUIRY_STATUS'
    )
  ),
  entity_type text NOT NULL,
  entity_id uuid,
  entity_label text NOT NULL,
  diff jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Performance indexes (properties.slug already has a unique B-tree index via UNIQUE constraint)
CREATE INDEX idx_properties_category_tx_status
  ON public.properties (category, transaction_type, status);

CREATE INDEX idx_property_media_property_sort
  ON public.property_media (property_id, sort_order);

CREATE INDEX idx_inquiries_status_partner
  ON public.inquiries (status, assigned_partner_id);

CREATE INDEX idx_admin_audit_logs_created_actor_action
  ON public.admin_audit_logs (created_at DESC, actor_user_id, action);

-- Generic updated_at maintenance trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_admin_profiles_updated_at
  BEFORE UPDATE ON public.admin_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_properties_updated_at
  BEFORE UPDATE ON public.properties
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_inquiries_updated_at
  BEFORE UPDATE ON public.inquiries
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Prevent deactivating, demoting, or deleting the last active super_admin
CREATE OR REPLACE FUNCTION public.prevent_removing_last_super_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_remaining_count int;
BEGIN
  IF OLD.role = 'super_admin' AND OLD.is_active = true THEN
    IF TG_OP = 'DELETE' OR NEW.is_active = false OR NEW.role <> 'super_admin' THEN
      -- Serialize concurrent super_admin demotions/deactivations within the transaction
      PERFORM pg_advisory_xact_lock(hashtext('public.admin_profiles.super_admin'));

      SELECT count(*)::int
      INTO v_remaining_count
      FROM public.admin_profiles
      WHERE role = 'super_admin'
        AND is_active = true
        AND id <> OLD.id;

      IF v_remaining_count = 0 THEN
        RAISE EXCEPTION 'Cannot deactivate, demote, or delete the last active super_admin';
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_admin_profiles_last_super_admin
  BEFORE UPDATE OR DELETE ON public.admin_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_removing_last_super_admin();
