-- Migration: Support organizer access request during registration in handle_new_user trigger
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_request_organizer boolean;
  v_venue_name text;
  v_city text;
  v_phone text;
  v_notes text;
  v_full_name text;
  v_nickname text;
  v_organizer_status text;
  v_organizer_requested_at timestamptz;
BEGIN
  v_request_organizer := COALESCE(
    (NEW.raw_user_meta_data->>'request_organizer')::boolean,
    NEW.raw_user_meta_data->>'request_organizer' = 'true',
    NEW.raw_user_meta_data->>'role' = 'organizer',
    false
  );

  v_full_name := COALESCE(NEW.raw_user_meta_data->>'full_name', '');
  v_nickname := COALESCE(NEW.raw_user_meta_data->>'nickname', NULLIF(v_full_name, ''), split_part(NEW.email, '@', 1));
  v_venue_name := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'venue_name'), ''), '');
  v_city := NULLIF(TRIM(NEW.raw_user_meta_data->>'city'), '');
  v_phone := NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), '');
  v_notes := NULLIF(TRIM(NEW.raw_user_meta_data->>'notes'), '');

  IF v_request_organizer THEN
    v_organizer_status := 'pending';
    v_organizer_requested_at := now();
  ELSE
    v_organizer_status := 'none';
    v_organizer_requested_at := NULL;
  END IF;

  INSERT INTO public.profiles (
    id, 
    email, 
    full_name, 
    nickname, 
    role, 
    organizer_status,
    organizer_requested_at,
    venue_name,
    address,
    phone,
    venue_description
  )
  VALUES (
    NEW.id,
    NEW.email,
    v_full_name,
    v_nickname,
    'player',
    v_organizer_status,
    v_organizer_requested_at,
    v_venue_name,
    v_city,
    v_phone,
    v_notes
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      full_name = CASE WHEN public.profiles.full_name = '' OR public.profiles.full_name IS NULL THEN EXCLUDED.full_name ELSE public.profiles.full_name END,
      nickname = COALESCE(public.profiles.nickname, EXCLUDED.nickname),
      organizer_status = CASE 
        WHEN public.profiles.organizer_status = 'none' AND v_request_organizer THEN 'pending'
        ELSE public.profiles.organizer_status
      END,
      organizer_requested_at = CASE 
        WHEN public.profiles.organizer_requested_at IS NULL AND v_request_organizer THEN now()
        ELSE public.profiles.organizer_requested_at
      END,
      venue_name = CASE WHEN public.profiles.venue_name = '' OR public.profiles.venue_name IS NULL THEN EXCLUDED.venue_name ELSE public.profiles.venue_name END,
      address = COALESCE(public.profiles.address, EXCLUDED.address),
      phone = COALESCE(public.profiles.phone, EXCLUDED.phone),
      venue_description = COALESCE(public.profiles.venue_description, EXCLUDED.venue_description),
      updated_at = now();

  -- If organizer access was requested, record an organizer application row if one does not already exist
  IF v_request_organizer THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.organizer_applications 
      WHERE user_id = NEW.id AND status = 'pending'
    ) THEN
      INSERT INTO public.organizer_applications (
        user_id,
        venue_name,
        city,
        phone,
        notes,
        status
      ) VALUES (
        NEW.id,
        v_venue_name,
        v_city,
        v_phone,
        v_notes,
        'pending'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
