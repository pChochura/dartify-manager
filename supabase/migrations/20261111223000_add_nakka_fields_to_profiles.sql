-- Store linked Nakka profile identifier and summary snapshot directly on public.profiles
-- so public/unauthenticated views of /player/[id] can display linked Nakka stats.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS nakka_player_id text,
  ADD COLUMN IF NOT EXISTS nakka_stats jsonb;

-- Backfill any existing users whose Nakka integration was previously stored only in auth.users.raw_user_meta_data
UPDATE public.profiles p
SET
  nakka_player_id = CASE
    WHEN jsonb_typeof(u.raw_user_meta_data->'nakka_player_id') = 'string'
      AND NULLIF(btrim(u.raw_user_meta_data->>'nakka_player_id'), '') IS NOT NULL
    THEN btrim(u.raw_user_meta_data->>'nakka_player_id')
    ELSE p.nakka_player_id
  END,
  nakka_stats = CASE
    WHEN jsonb_typeof(u.raw_user_meta_data->'nakka_stats') = 'object'
    THEN u.raw_user_meta_data->'nakka_stats'
    ELSE p.nakka_stats
  END,
  updated_at = COALESCE(p.updated_at, now())
FROM auth.users u
WHERE p.id = u.id
  AND (
    (
      jsonb_typeof(u.raw_user_meta_data->'nakka_player_id') = 'string'
      AND NULLIF(btrim(u.raw_user_meta_data->>'nakka_player_id'), '') IS NOT NULL
    )
    OR jsonb_typeof(u.raw_user_meta_data->'nakka_stats') = 'object'
  );
