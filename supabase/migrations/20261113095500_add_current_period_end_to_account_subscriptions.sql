-- Migration: Add current_period_end to account_subscriptions table and reload schema cache

ALTER TABLE public.account_subscriptions
ADD COLUMN IF NOT EXISTS current_period_end TIMESTAMPTZ DEFAULT NULL;

-- Notify PostgREST to reload its schema cache immediately
NOTIFY pgrst, 'reload schema';
