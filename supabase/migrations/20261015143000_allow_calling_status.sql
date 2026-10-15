ALTER TABLE boards DROP CONSTRAINT IF EXISTS boards_status_check;
ALTER TABLE boards ADD CONSTRAINT boards_status_check 
  CHECK (status = ANY (ARRAY['idle'::text, 'active'::text, 'available'::text, 'in_use'::text, 'disabled'::text, 'calling'::text]));

ALTER TABLE matches DROP CONSTRAINT IF EXISTS matches_status_check;
ALTER TABLE matches ADD CONSTRAINT matches_status_check 
  CHECK (status = ANY (ARRAY['pending'::text, 'in_progress'::text, 'completed'::text, 'walkover'::text, 'bye'::text, 'calling'::text]));
