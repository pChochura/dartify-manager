-- Migration: Add registration_fields column to tournaments table
ALTER TABLE public.tournaments
  ADD COLUMN IF NOT EXISTS registration_fields JSONB DEFAULT '[]'::jsonb;
