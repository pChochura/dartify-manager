-- Enable Supabase Realtime for organizer_applications
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'organizer_applications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.organizer_applications;
  END IF;
END $$;

ALTER TABLE public.organizer_applications REPLICA IDENTITY FULL;
