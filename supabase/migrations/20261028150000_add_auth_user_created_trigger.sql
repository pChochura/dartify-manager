-- Create the profile row whenever a new auth user signs up.
-- The trigger lives on the auth schema, so it was never captured by the schema baseline.
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Backfill users created while the trigger was missing.
INSERT INTO public.profiles (id, email, full_name, nickname, role, organizer_status)
SELECT
  u.id,
  u.email,
  COALESCE(u.raw_user_meta_data->>'full_name', ''),
  COALESCE(u.raw_user_meta_data->>'nickname', u.raw_user_meta_data->>'full_name', split_part(u.email, '@', 1)),
  'player',
  'none'
FROM auth.users u
WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id);
