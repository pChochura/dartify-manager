-- Add explicit foreign key constraint from club_memberships.user_id to public.profiles.id
-- This allows PostgREST to resolve the 'profiles' embedded relationship in joins.

ALTER TABLE public.club_memberships 
  DROP CONSTRAINT IF EXISTS club_memberships_user_id_profiles_fkey;

ALTER TABLE public.club_memberships 
  ADD CONSTRAINT club_memberships_user_id_profiles_fkey 
  FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

NOTIFY pgrst, 'reload schema';
