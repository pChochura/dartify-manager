-- Add option for organizer to configure whether tournament requires entry fee
ALTER TABLE public.tournaments
  ADD COLUMN IF NOT EXISTS requires_fee BOOLEAN NOT NULL DEFAULT TRUE;
