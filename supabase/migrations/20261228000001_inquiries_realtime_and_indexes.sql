-- Step 07: Add public.inquiries to supabase_realtime publication & add rate-limit / round-robin indexes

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
        AND tablename = 'inquiries'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.inquiries;
    END IF;
  END IF;
END;
$$;

-- Fast rolling-window rate-limit lookups by normalized client phone
CREATE INDEX IF NOT EXISTS idx_inquiries_phone_created_at
  ON public.inquiries (client_phone, created_at DESC);

-- Fast deterministic round-robin lookups per assigned partner
CREATE INDEX IF NOT EXISTS idx_inquiries_partner_created_at
  ON public.inquiries (assigned_partner_id, created_at DESC);
