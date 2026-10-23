-- Add optional entry fee amount text to tournaments (e.g. '30 zł', '20 PLN')
ALTER TABLE public.tournaments
ADD COLUMN IF NOT EXISTS entry_fee_amount TEXT NULL;
