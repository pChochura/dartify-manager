-- Migration: Account Subscriptions, Tournament Start Events, and Atomic Quota Guard RPC

-- 1. Create Enums if they do not exist
DO $$ BEGIN
  CREATE TYPE account_tier AS ENUM ('free', 'starter', 'pro', 'enterprise');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE subscription_status AS ENUM ('active', 'past_due', 'canceled', 'trialing');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 2. Create account_subscriptions table
CREATE TABLE IF NOT EXISTS public.account_subscriptions (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tier account_tier NOT NULL DEFAULT 'free',
  status subscription_status NOT NULL DEFAULT 'active',
  subscribed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  cycle_anchor_day INT NOT NULL DEFAULT EXTRACT(DAY FROM now())::INT,
  current_period_end TIMESTAMPTZ DEFAULT NULL,
  custom_overrides JSONB DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_account_subscriptions_status ON public.account_subscriptions(status);

-- 3. Create tournament_start_events ledger
CREATE TABLE IF NOT EXISTS public.tournament_start_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  organizer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  is_reopen_start BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_start_events_organizer_date ON public.tournament_start_events(organizer_id, started_at);
CREATE INDEX IF NOT EXISTS idx_start_events_tournament ON public.tournament_start_events(tournament_id);

-- 4. Enable Row Level Security (RLS)
ALTER TABLE public.account_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournament_start_events ENABLE ROW LEVEL SECURITY;

-- Subscriptions RLS
DROP POLICY IF EXISTS "Users can read own subscription" ON public.account_subscriptions;
CREATE POLICY "Users can read own subscription"
  ON public.account_subscriptions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can manage all subscriptions" ON public.account_subscriptions;
CREATE POLICY "Admins can manage all subscriptions"
  ON public.account_subscriptions
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Tournament start events RLS
DROP POLICY IF EXISTS "Organizers can read own start events" ON public.tournament_start_events;
CREATE POLICY "Organizers can read own start events"
  ON public.tournament_start_events
  FOR SELECT
  TO authenticated
  USING (auth.uid() = organizer_id);

-- 5. Atomic Quota & Concurrency Guard RPC
CREATE OR REPLACE FUNCTION public.start_tournament_with_quota_guard(
  p_tournament_id UUID,
  p_organizer_id UUID,
  p_max_monthly_quota INT,
  p_max_concurrent INT,
  p_period_start TIMESTAMPTZ,
  p_is_reopen BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_cycle_starts_count INT;
  v_active_tournaments_count INT;
  v_current_status TEXT;
BEGIN
  -- 1. Check tournament ownership and current status
  SELECT status INTO v_current_status
  FROM public.tournaments
  WHERE id = p_tournament_id AND organizer_id = p_organizer_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'NOT_FOUND');
  END IF;

  -- 2. Concurrency Check: Count tournaments currently in_progress for this organizer
  -- (excluding the target tournament)
  SELECT count(*)
  INTO v_active_tournaments_count
  FROM public.tournaments
  WHERE organizer_id = p_organizer_id
    AND status = 'in_progress'
    AND id != p_tournament_id;

  IF p_max_concurrent != -1 AND v_active_tournaments_count >= p_max_concurrent THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'CONCURRENCY_LIMIT_REACHED',
      'active_count', v_active_tournaments_count,
      'limit', p_max_concurrent
    );
  END IF;

  -- 3. Monthly Cycle Starts Check from ledger
  SELECT count(*)
  INTO v_cycle_starts_count
  FROM public.tournament_start_events
  WHERE organizer_id = p_organizer_id
    AND started_at >= p_period_start;

  IF p_max_monthly_quota != -1 AND v_cycle_starts_count >= p_max_monthly_quota THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'MONTHLY_QUOTA_EXCEEDED',
      'starts_count', v_cycle_starts_count,
      'limit', p_max_monthly_quota
    );
  END IF;

  -- 4. Record event in the ledger
  INSERT INTO public.tournament_start_events (tournament_id, organizer_id, is_reopen_start)
  VALUES (p_tournament_id, p_organizer_id, p_is_reopen);

  -- 5. Atomically update tournament status to in_progress
  UPDATE public.tournaments
  SET status = 'in_progress', updated_at = now()
  WHERE id = p_tournament_id;

  RETURN jsonb_build_object(
    'success', true,
    'starts_count', v_cycle_starts_count + 1,
    'active_count', v_active_tournaments_count + 1
  );
END;
$$;
