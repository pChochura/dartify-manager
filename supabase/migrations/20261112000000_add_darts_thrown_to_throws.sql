-- Record exact darts thrown in a visit (1-3 on checkout turns, 3 otherwise)
-- and darts attempted at double (0-3) so best-leg and checkout stats never
-- have to assume every finishing visit consumed all 3 darts.
ALTER TABLE public.throws
  ADD COLUMN IF NOT EXISTS darts_thrown integer,
  ADD COLUMN IF NOT EXISTS darts_at_double integer;

ALTER TABLE public.throws
  DROP CONSTRAINT IF EXISTS throws_darts_thrown_check,
  ADD CONSTRAINT throws_darts_thrown_check
    CHECK (darts_thrown IS NULL OR (darts_thrown >= 1 AND darts_thrown <= 3));

ALTER TABLE public.throws
  DROP CONSTRAINT IF EXISTS throws_darts_at_double_check,
  ADD CONSTRAINT throws_darts_at_double_check
    CHECK (darts_at_double IS NULL OR (darts_at_double >= 0 AND darts_at_double <= 3));
