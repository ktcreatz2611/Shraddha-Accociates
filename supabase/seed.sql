-- Step 03: Local Development Seed Data ONLY (Never run against production)
-- Dev-only test password for all 3 seeded local founding partners: DevPartner!2026

DO $$
DECLARE
  v_naresh_uid uuid := '11111111-1111-4111-8111-111111111101';
  v_sanjay_uid uuid := '11111111-1111-4111-8111-111111111102';
  v_rahul_uid  uuid := '11111111-1111-4111-8111-111111111103';

  v_naresh_profile uuid := '22222222-2222-4222-8222-222222222201';
  v_sanjay_profile uuid := '22222222-2222-4222-8222-222222222202';
  v_rahul_profile  uuid := '22222222-2222-4222-8222-222222222203';

  v_prop_res_id   uuid := '33333333-3333-4333-8333-333333333301';
  v_prop_com_id   uuid := '33333333-3333-4333-8333-333333333302';
  v_prop_ind_id   uuid := '33333333-3333-4333-8333-333333333303';
  v_prop_draft_id uuid := '33333333-3333-4333-8333-333333333304';

  v_dev_password_hash text := extensions.crypt('DevPartner!2026', extensions.gen_salt('bf'));
BEGIN
  -- 1. Seed local dev auth.users (GoTrue token columns populated with '' instead of NULL)
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    confirmation_token,
    recovery_token,
    email_change_token_new,
    email_change,
    email_change_token_current,
    reauthentication_token,
    phone_change,
    phone_change_token,
    raw_app_meta_data,
    raw_user_meta_data,
    is_sso_user,
    is_anonymous,
    created_at,
    updated_at
  )
  VALUES
    (
      '00000000-0000-0000-0000-000000000000',
      v_naresh_uid,
      'authenticated',
      'authenticated',
      'nareshkumareldeco@gmail.com',
      v_dev_password_hash,
      now(),
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Naresh Kumar"}'::jsonb,
      false,
      false,
      now(),
      now()
    ),
    (
      '00000000-0000-0000-0000-000000000000',
      v_sanjay_uid,
      'authenticated',
      'authenticated',
      'spsanjaygaur@gmail.com',
      v_dev_password_hash,
      now(),
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Sanjay Singh"}'::jsonb,
      false,
      false,
      now(),
      now()
    ),
    (
      '00000000-0000-0000-0000-000000000000',
      v_rahul_uid,
      'authenticated',
      'authenticated',
      'rahuljumar@gmail.com',
      v_dev_password_hash,
      now(),
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Rahul Kumar"}'::jsonb,
      false,
      false,
      now(),
      now()
    )
  ON CONFLICT (id) DO NOTHING;

  -- 2. Matching auth.identities rows for email/password sign-in
  INSERT INTO auth.identities (
    id,
    provider_id,
    user_id,
    identity_data,
    provider,
    last_sign_in_at,
    created_at,
    updated_at
  )
  VALUES
    (
      gen_random_uuid(),
      v_naresh_uid::text,
      v_naresh_uid,
      jsonb_build_object(
        'sub', v_naresh_uid::text,
        'email', 'nareshkumareldeco@gmail.com',
        'email_verified', true,
        'phone_verified', false
      ),
      'email',
      now(),
      now(),
      now()
    ),
    (
      gen_random_uuid(),
      v_sanjay_uid::text,
      v_sanjay_uid,
      jsonb_build_object(
        'sub', v_sanjay_uid::text,
        'email', 'spsanjaygaur@gmail.com',
        'email_verified', true,
        'phone_verified', false
      ),
      'email',
      now(),
      now(),
      now()
    ),
    (
      gen_random_uuid(),
      v_rahul_uid::text,
      v_rahul_uid,
      jsonb_build_object(
        'sub', v_rahul_uid::text,
        'email', 'rahuljumar@gmail.com',
        'email_verified', true,
        'phone_verified', false
      ),
      'email',
      now(),
      now(),
      now()
    )
  ON CONFLICT (provider_id, provider) DO NOTHING;

  -- 3. Founding 3 super_admin profiles
  INSERT INTO public.admin_profiles (
    id,
    user_id,
    full_name,
    email,
    phones,
    role,
    is_active
  )
  VALUES
    (
      v_naresh_profile,
      v_naresh_uid,
      'Naresh Kumar',
      'nareshkumareldeco@gmail.com',
      ARRAY['7838683434'],
      'super_admin',
      true
    ),
    (
      v_sanjay_profile,
      v_sanjay_uid,
      'Sanjay Singh',
      'spsanjaygaur@gmail.com',
      ARRAY['9899009222', '9899668626'],
      'super_admin',
      true
    ),
    (
      v_rahul_profile,
      v_rahul_uid,
      'Rahul Kumar',
      'rahuljumar@gmail.com',
      ARRAY['7903450833'],
      'super_admin',
      true
    )
  ON CONFLICT (id) DO NOTHING;

  -- 4. Greater Noida sample properties (3 published + 1 draft for RLS verification)
  INSERT INTO public.properties (
    id,
    slug,
    title,
    transaction_type,
    category,
    status,
    price_inr,
    area_sqft,
    bedrooms,
    bathrooms,
    floor_number,
    total_floors,
    facing,
    sector_location,
    address,
    amenities,
    description,
    three_d_config,
    assigned_partner_id,
    created_by,
    updated_by
  )
  VALUES
    (
      v_prop_res_id,
      'alpha-1-sunlit-3bhk-apartment',
      'Sunlit 3BHK Corner Residence — Alpha-1',
      'sale',
      'residential',
      'available',
      11500000,
      1680,
      3,
      3,
      6,
      14,
      'North-East',
      'Alpha-1',
      'Block C, Alpha-1, Greater Noida, Uttar Pradesh 201308',
      ARRAY['Reserved Covered Parking', '24x7 Power Backup', 'Park Facing', 'Gated Security', 'Lift Access'],
      'Corner 3BHK residential apartment overlooking green belt in Alpha-1 with modular kitchen and wide balconies.',
      '{"tower":"Alpha Residency","floors":14,"highlightedFloor":6,"unitLayout":"3BHK-Corner","accentColor":"#D96B27"}'::jsonb,
      v_naresh_profile,
      v_naresh_profile,
      v_naresh_profile
    ),
    (
      v_prop_com_id,
      'msx-tower-2-executive-office-suite',
      'Executive Furnished Office Suite — MSX Tower-2',
      'rent',
      'commercial',
      'available',
      48000,
      920,
      NULL,
      1,
      2,
      8,
      'East',
      'Alpha-1 (MSX Tower-2)',
      'Suite 218, 2nd Floor, MSX Tower-2, Alpha-1 Commercial Belt, Greater Noida',
      ARRAY['High-Speed Fiber Ready', 'Conference Cabin', 'Central AC', 'Visitor Parking', 'CCTV Surveillance'],
      'Ready-to-move executive office suite in MSX Tower-2 near Alpha-1 Metro station with reception and glass cabin.',
      '{"tower":"MSX Tower-2","floors":8,"highlightedFloor":2,"unitLayout":"Commercial-Suite","accentColor":"#C6A15B"}'::jsonb,
      v_sanjay_profile,
      v_sanjay_profile,
      v_sanjay_profile
    ),
    (
      v_prop_ind_id,
      'ecotech-iii-industrial-plot-2000-sqm',
      'Corner Industrial Plot & Shed — Ecotech-III',
      'sale',
      'industrial',
      'available',
      68500000,
      21528,
      NULL,
      2,
      0,
      1,
      'North',
      'Ecotech-III',
      'Plot B-42, Udyog Kendra, Ecotech-III, Greater Noida, Uttar Pradesh 201306',
      ARRAY['24m Wide Road', 'Three-Phase Industrial Power', 'Loading Bay', 'Boundary Wall', 'Fire NOC Ready'],
      'Prime industrial plot with pre-engineered shed structure, wide container turning radius, and clear title.',
      '{"tower":"Ecotech Industrial Park","floors":1,"highlightedFloor":1,"unitLayout":"Industrial-Bay","accentColor":"#0F1E36"}'::jsonb,
      v_rahul_profile,
      v_rahul_profile,
      v_rahul_profile
    ),
    (
      v_prop_draft_id,
      'gamma-2-upcoming-villa-draft',
      'Upcoming Independent Villa (Draft) — Gamma-2',
      'sale',
      'residential',
      'draft',
      24000000,
      2650,
      4,
      4,
      0,
      2,
      'North-East',
      'Gamma-2',
      'Block D, Gamma-2, Greater Noida, Uttar Pradesh 201308',
      ARRAY['Private Lawn', 'Double Garage'],
      'Internal draft listing pending owner verification before public release.',
      '{"tower":"Gamma Villa","floors":2,"highlightedFloor":1,"unitLayout":"4BHK-Villa","accentColor":"#D96B27"}'::jsonb,
      v_naresh_profile,
      v_naresh_profile,
      v_naresh_profile
    )
  ON CONFLICT (id) DO NOTHING;

  -- 5. Sample property_media entries (placeholder Cloudinary public IDs for dev)
  INSERT INTO public.property_media (
    id,
    property_id,
    media_type,
    cloudinary_public_id,
    secure_url,
    caption,
    sort_order,
    is_cover,
    uploaded_by
  )
  VALUES
    (
      '44444444-4444-4444-8444-444444444401',
      v_prop_res_id,
      'photo',
      'shraddha-dev/alpha-1-living-room',
      'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg',
      'Alpha-1 Corner Living Area',
      0,
      true,
      v_naresh_profile
    ),
    (
      '44444444-4444-4444-8444-444444444402',
      v_prop_com_id,
      'photo',
      'shraddha-dev/msx-tower-2-suite',
      'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg',
      'MSX Tower-2 Executive Workspace',
      0,
      true,
      v_sanjay_profile
    ),
    (
      '44444444-4444-4444-8444-444444444403',
      v_prop_draft_id,
      'photo',
      'shraddha-dev/gamma-2-draft-exterior',
      'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg',
      'Draft Villa Exterior (Hidden from Public)',
      0,
      true,
      v_naresh_profile
    )
  ON CONFLICT (id) DO NOTHING;
END;
$$;
