-- Create feature_flags table
CREATE TABLE IF NOT EXISTS public.feature_flags (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Enable RLS
ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;

-- Allow read access for everyone (needed by client and server for feature gating)
CREATE POLICY "Feature flags are viewable by everyone"
  ON public.feature_flags
  FOR SELECT
  USING (true);

-- Allow full management for platform administrators
CREATE POLICY "Feature flags manageable by admin"
  ON public.feature_flags
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

-- Insert initial chromecast_button feature flag (default disabled)
INSERT INTO public.feature_flags (id, name, description, enabled)
VALUES (
  'chromecast_button',
  'Chromecast / TV Casting',
  'Show Chromecast streaming button and dialog in TV Scoreboard',
  false
)
ON CONFLICT (id) DO NOTHING;

-- Enable Supabase Realtime for feature_flags
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'feature_flags'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.feature_flags;
  END IF;
END;
$$;
