-- Migration: Add clubs, club memberships, and untangle venue_name from club

-- 1. Untangle profiles: add venue_name and populate from legacy club
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS venue_name text;

UPDATE public.profiles
SET venue_name = club
WHERE venue_name IS NULL AND club IS NOT NULL;

ALTER TABLE public.profiles DROP COLUMN IF EXISTS club;

-- 2. Create clubs table
CREATE TABLE IF NOT EXISTS public.clubs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  logo_url TEXT,
  city TEXT,
  address TEXT,
  website TEXT,
  requires_approval BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT clubs_name_min_length CHECK (char_length(trim(name)) >= 2),
  CONSTRAINT clubs_slug_min_length CHECK (char_length(trim(slug)) >= 2)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_clubs_slug ON public.clubs(slug);
CREATE INDEX IF NOT EXISTS idx_clubs_owner_id ON public.clubs(owner_id);

-- 3. Create club_memberships table
CREATE TABLE IF NOT EXISTS public.club_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected', 'left', 'removed')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  decided_at TIMESTAMPTZ,
  decided_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- Invariant: One active club per player (pending or approved)
CREATE UNIQUE INDEX IF NOT EXISTS idx_club_memberships_single_active_user 
  ON public.club_memberships(user_id) 
  WHERE status IN ('pending', 'approved');

-- Invariant: Unique pending or approved request per club and player
CREATE UNIQUE INDEX IF NOT EXISTS idx_club_memberships_unique_club_user
  ON public.club_memberships(club_id, user_id)
  WHERE status IN ('pending', 'approved');

CREATE INDEX IF NOT EXISTS idx_club_memberships_club_status ON public.club_memberships(club_id, status);
CREATE INDEX IF NOT EXISTS idx_club_memberships_user_status ON public.club_memberships(user_id, status);

-- 4. Trigger: when requires_approval changes from true to false, auto-approve pending memberships
CREATE OR REPLACE FUNCTION public.handle_club_requires_approval_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.requires_approval = true AND NEW.requires_approval = false THEN
    UPDATE public.club_memberships
    SET status = 'approved',
        decided_at = now(),
        decided_by = NEW.owner_id
    WHERE club_id = NEW.id AND status = 'pending';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_club_requires_approval_change ON public.clubs;
CREATE TRIGGER trg_club_requires_approval_change
  AFTER UPDATE OF requires_approval ON public.clubs
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_club_requires_approval_change();

-- 5. Row Level Security
ALTER TABLE public.clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_memberships ENABLE ROW LEVEL SECURITY;

-- Clubs are always public
DROP POLICY IF EXISTS "Public clubs are viewable by everyone" ON public.clubs;
CREATE POLICY "Public clubs are viewable by everyone"
  ON public.clubs FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Owners can insert their clubs" ON public.clubs;
CREATE POLICY "Owners can insert their clubs"
  ON public.clubs FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Owners can update their clubs" ON public.clubs;
CREATE POLICY "Owners can update their clubs"
  ON public.clubs FOR UPDATE
  TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "Owners can delete their clubs" ON public.clubs;
CREATE POLICY "Owners can delete their clubs"
  ON public.clubs FOR DELETE
  TO authenticated
  USING (auth.uid() = owner_id);

-- Memberships:
-- Approved memberships are viewable by anyone (public club roster).
-- Pending/rejected/left/removed are viewable by user themselves or the club owner.
DROP POLICY IF EXISTS "Public approved memberships are viewable by everyone" ON public.club_memberships;
CREATE POLICY "Public approved memberships are viewable by everyone"
  ON public.club_memberships FOR SELECT
  USING (
    status = 'approved'
    OR auth.uid() = user_id
    OR auth.uid() IN (SELECT owner_id FROM public.clubs WHERE id = club_memberships.club_id)
  );

-- 6. RPC: request_club_membership
CREATE OR REPLACE FUNCTION public.request_club_membership(p_club_id UUID)
RETURNS public.club_memberships
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_requires_approval BOOLEAN;
  v_owner_id UUID;
  v_existing_status TEXT;
  v_new_status TEXT;
  v_decided_at TIMESTAMPTZ;
  v_decided_by UUID;
  v_membership public.club_memberships;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'unauthenticated';
  END IF;

  -- Verify club exists
  SELECT requires_approval, owner_id INTO v_requires_approval, v_owner_id
  FROM public.clubs
  WHERE id = p_club_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'clubNotFound';
  END IF;

  -- Check if user already has an active membership in any club
  SELECT status INTO v_existing_status
  FROM public.club_memberships
  WHERE user_id = v_user_id AND status IN ('pending', 'approved')
  LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION 'alreadyHasActiveMembership';
  END IF;

  IF v_requires_approval THEN
    v_new_status := 'pending';
    v_decided_at := NULL;
    v_decided_by := NULL;
  ELSE
    v_new_status := 'approved';
    v_decided_at := now();
    v_decided_by := v_owner_id;
  END IF;

  INSERT INTO public.club_memberships (
    club_id,
    user_id,
    status,
    requested_at,
    decided_at,
    decided_by
  ) VALUES (
    p_club_id,
    v_user_id,
    v_new_status,
    now(),
    v_decided_at,
    v_decided_by
  )
  RETURNING * INTO v_membership;

  RETURN v_membership;
END;
$$;

-- 7. RPC: decide_club_membership
CREATE OR REPLACE FUNCTION public.decide_club_membership(p_membership_id UUID, p_approve BOOLEAN)
RETURNS public.club_memberships
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_membership public.club_memberships;
  v_owner_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'unauthenticated';
  END IF;

  SELECT m.*, c.owner_id INTO v_membership
  FROM public.club_memberships m
  JOIN public.clubs c ON c.id = m.club_id
  WHERE m.id = p_membership_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'membershipNotFound';
  END IF;

  IF v_membership.decided_by IS NULL AND v_membership.status != 'pending' THEN
    RAISE EXCEPTION 'invalidMembershipStatus';
  END IF;

  -- Only club owner can decide
  SELECT owner_id INTO v_owner_id
  FROM public.clubs
  WHERE id = v_membership.club_id;

  IF v_owner_id != v_user_id THEN
    RAISE EXCEPTION 'notClubOwner';
  END IF;

  UPDATE public.club_memberships
  SET status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
      decided_at = now(),
      decided_by = v_user_id
  WHERE id = p_membership_id
  RETURNING * INTO v_membership;

  RETURN v_membership;
END;
$$;

-- 8. RPC: leave_club (for player to leave or cancel pending request)
CREATE OR REPLACE FUNCTION public.leave_club(p_club_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_membership_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'unauthenticated';
  END IF;

  SELECT id INTO v_membership_id
  FROM public.club_memberships
  WHERE club_id = p_club_id AND user_id = v_user_id AND status IN ('pending', 'approved')
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'membershipNotFound';
  END IF;

  UPDATE public.club_memberships
  SET status = 'left',
      decided_at = now()
  WHERE id = v_membership_id;

  RETURN true;
END;
$$;

-- 9. RPC: remove_club_member (for owner to remove a member)
CREATE OR REPLACE FUNCTION public.remove_club_member(p_membership_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_club_id UUID;
  v_owner_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'unauthenticated';
  END IF;

  SELECT club_id INTO v_club_id
  FROM public.club_memberships
  WHERE id = p_membership_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'membershipNotFound';
  END IF;

  SELECT owner_id INTO v_owner_id
  FROM public.clubs
  WHERE id = v_club_id;

  IF v_owner_id != v_user_id THEN
    RAISE EXCEPTION 'notClubOwner';
  END IF;

  UPDATE public.club_memberships
  SET status = 'removed',
      decided_at = now(),
      decided_by = v_user_id
  WHERE id = p_membership_id;

  RETURN true;
END;
$$;

-- Permissions
GRANT SELECT ON TABLE public.clubs TO anon;
GRANT ALL ON TABLE public.clubs TO authenticated;
GRANT SELECT ON TABLE public.club_memberships TO anon;
GRANT SELECT ON TABLE public.club_memberships TO authenticated;

GRANT EXECUTE ON FUNCTION public.request_club_membership(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decide_club_membership(UUID, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_club(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_club_member(UUID) TO authenticated;
