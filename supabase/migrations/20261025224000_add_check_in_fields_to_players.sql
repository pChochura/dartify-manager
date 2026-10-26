-- Migration: Add check-in, fee, and registration fields to players table
ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS check_in_status TEXT NOT NULL DEFAULT 'registered' 
    CHECK (check_in_status IN ('registered', 'confirmed', 'absent')),
  ADD COLUMN IF NOT EXISTS fee_paid BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS checked_in_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS registration_data JSONB DEFAULT '{}'::jsonb;
