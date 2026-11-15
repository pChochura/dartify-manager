-- Add support for group tie-breaker matches with customizable resolution forms
ALTER TABLE matches
  ADD COLUMN IF NOT EXISTS is_tiebreaker boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS tiebreaker_forms text[] DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS selected_tiebreaker_form text DEFAULT NULL;
