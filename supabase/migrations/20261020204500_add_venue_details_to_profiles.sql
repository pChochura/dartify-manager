-- Migration: Add venue details (address, image, description, website) to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS address text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS venue_image_url text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS venue_description text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS website text;
