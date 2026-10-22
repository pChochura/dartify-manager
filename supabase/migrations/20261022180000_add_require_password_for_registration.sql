-- Add option for organizer to require password for tournament registration
ALTER TABLE public.tournaments
  ADD COLUMN IF NOT EXISTS require_password_for_registration BOOLEAN NOT NULL DEFAULT FALSE;
