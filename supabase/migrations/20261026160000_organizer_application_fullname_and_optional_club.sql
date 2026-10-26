-- Migration: Make club/venue optional for organizer applications
ALTER TABLE public.organizer_applications ALTER COLUMN venue_name DROP NOT NULL;
ALTER TABLE public.organizer_applications ALTER COLUMN venue_name SET DEFAULT '';
