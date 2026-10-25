-- Migration: Add organizer role access control, applications workflow, and admin review

-- 1. Extend profiles table with role and organizer approval status
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'player' 
    CHECK (role IN ('player', 'organizer', 'admin')),
  ADD COLUMN IF NOT EXISTS organizer_status TEXT NOT NULL DEFAULT 'none' 
    CHECK (organizer_status IN ('none', 'pending', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS organizer_requested_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS organizer_approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS organizer_rejection_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_organizer_status ON public.profiles(organizer_status);

-- 2. Helper functions for role authorization
CREATE OR REPLACE FUNCTION public.is_admin(p_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_user_id AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_organizer_or_admin(p_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_user_id 
      AND (
        (role IN ('organizer', 'admin') AND organizer_status = 'approved')
        OR role = 'admin'
      )
  );
$$;

-- 3. Organizer Applications table for tracking audit trail and review history
CREATE TABLE IF NOT EXISTS public.organizer_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  venue_name TEXT NOT NULL,
  city TEXT,
  phone TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_organizer_applications_user_id ON public.organizer_applications(user_id);
CREATE INDEX IF NOT EXISTS idx_organizer_applications_status ON public.organizer_applications(status);

ALTER TABLE public.organizer_applications ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'organizer_applications' AND policyname = 'Users can view own applications or admins can view all'
  ) THEN
    CREATE POLICY "Users can view own applications or admins can view all"
      ON public.organizer_applications FOR SELECT
      USING (auth.uid() = user_id OR public.is_admin(auth.uid()));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'organizer_applications' AND policyname = 'Users can submit applications'
  ) THEN
    CREATE POLICY "Users can submit applications"
      ON public.organizer_applications FOR INSERT
      WITH CHECK (
        auth.uid() = user_id 
        AND NOT EXISTS (
          SELECT 1 FROM public.organizer_applications 
          WHERE user_id = auth.uid() AND status = 'pending'
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'organizer_applications' AND policyname = 'Admins can update applications'
  ) THEN
    CREATE POLICY "Admins can update applications"
      ON public.organizer_applications FOR UPDATE
      USING (public.is_admin(auth.uid()))
      WITH CHECK (public.is_admin(auth.uid()));
  END IF;
END $$;

-- 4. RPC Functions for applying and reviewing organizer status
CREATE OR REPLACE FUNCTION public.submit_organizer_application(
  p_venue_name TEXT,
  p_city TEXT DEFAULT NULL,
  p_phone TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_app_id UUID;
  v_existing_status TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT organizer_status INTO v_existing_status FROM public.profiles WHERE id = auth.uid();
  IF v_existing_status = 'approved' THEN
    RAISE EXCEPTION 'User is already an approved organizer';
  END IF;

  IF EXISTS (SELECT 1 FROM public.organizer_applications WHERE user_id = auth.uid() AND status = 'pending') THEN
    RAISE EXCEPTION 'An application is already pending review';
  END IF;

  INSERT INTO public.organizer_applications (user_id, venue_name, city, phone, notes, status)
  VALUES (
    auth.uid(), 
    TRIM(p_venue_name), 
    NULLIF(TRIM(p_city), ''), 
    NULLIF(TRIM(p_phone), ''), 
    NULLIF(TRIM(p_notes), ''), 
    'pending'
  )
  RETURNING id INTO v_app_id;

  UPDATE public.profiles
  SET organizer_status = 'pending',
      organizer_requested_at = now(),
      venue_name = COALESCE(NULLIF(TRIM(p_venue_name), ''), venue_name),
      phone = COALESCE(NULLIF(TRIM(p_phone), ''), phone),
      address = COALESCE(NULLIF(TRIM(p_city), ''), address),
      venue_description = COALESCE(NULLIF(TRIM(p_notes), ''), venue_description),
      updated_at = now()
  WHERE id = auth.uid();

  RETURN jsonb_build_object('success', true, 'application_id', v_app_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_review_organizer_application(
  p_application_id UUID,
  p_decision TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_app RECORD;
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Unauthorized: only admins can review organizer applications';
  END IF;

  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Invalid decision: must be approved or rejected';
  END IF;

  SELECT * INTO v_app FROM public.organizer_applications WHERE id = p_application_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Application not found';
  END IF;

  UPDATE public.organizer_applications
  SET status = p_decision,
      rejection_reason = CASE WHEN p_decision = 'rejected' THEN p_reason ELSE NULL END,
      reviewed_at = now(),
      reviewed_by = auth.uid()
  WHERE id = p_application_id;

  IF p_decision = 'approved' THEN
    UPDATE public.profiles
    SET role = 'organizer',
        organizer_status = 'approved',
        organizer_approved_at = now(),
        organizer_rejection_reason = NULL,
        updated_at = now()
    WHERE id = v_app.user_id;
  ELSE
    UPDATE public.profiles
    SET organizer_status = 'rejected',
        organizer_rejection_reason = p_reason,
        updated_at = now()
    WHERE id = v_app.user_id;
  END IF;

  RETURN jsonb_build_object('success', true, 'status', p_decision);
END;
$$;

-- 5. Trigger to prevent normal users from modifying their own role or approval status directly
CREATE OR REPLACE FUNCTION public.guard_profile_role_updates()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF (auth.uid() = OLD.id) AND NOT public.is_admin(auth.uid()) THEN
    NEW.role := OLD.role;
    NEW.organizer_status := OLD.organizer_status;
    NEW.organizer_requested_at := OLD.organizer_requested_at;
    NEW.organizer_approved_at := OLD.organizer_approved_at;
    NEW.organizer_rejection_reason := OLD.organizer_rejection_reason;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_guard_profile_role_updates') THEN
    CREATE TRIGGER trg_guard_profile_role_updates
      BEFORE UPDATE ON public.profiles
      FOR EACH ROW
      EXECUTE FUNCTION public.guard_profile_role_updates();
  END IF;
END $$;

-- 6. Update user trigger to always initialize users as player with organizer_status = 'none'
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, nickname, role, organizer_status)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'nickname', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    'player',
    'none'
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      full_name = EXCLUDED.full_name,
      nickname = COALESCE(public.profiles.nickname, EXCLUDED.nickname),
      updated_at = now();
  RETURN NEW;
END;
$$;

-- 7. RLS policies update for tournaments and clubs
ALTER POLICY "Organizers create tournaments" ON public.tournaments 
  WITH CHECK (auth.uid() = organizer_id AND public.is_organizer_or_admin(auth.uid()));

ALTER POLICY "Owners can insert their clubs" ON public.clubs 
  WITH CHECK (auth.uid() = owner_id AND public.is_organizer_or_admin(auth.uid()));

-- 8. Backfill existing organizers and admin
UPDATE public.profiles
SET role = 'organizer',
    organizer_status = 'approved',
    organizer_approved_at = now()
WHERE id IN (
  SELECT organizer_id FROM public.tournaments
  UNION SELECT organizer_id FROM public.leagues
  UNION SELECT owner_id FROM public.clubs
);

UPDATE public.profiles
SET role = 'admin',
    organizer_status = 'approved',
    organizer_approved_at = now()
WHERE email IN ('pchochura@gmail.com');
