-- Migration: Add Station Authority, Lease Fencing, and Rapid Board Pairing
-- Date: 2026-10-29

-- 1. Extend matches with station authority and lease fencing columns
ALTER TABLE "public"."matches"
  ADD COLUMN IF NOT EXISTS "station_session_id" UUID,
  ADD COLUMN IF NOT EXISTS "station_version" BIGINT DEFAULT 0 NOT NULL,
  ADD COLUMN IF NOT EXISTS "station_lease_epoch" INTEGER DEFAULT 1 NOT NULL,
  ADD COLUMN IF NOT EXISTS "active_station_name" TEXT,
  ADD COLUMN IF NOT EXISTS "lease_updated_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW();

CREATE INDEX IF NOT EXISTS "idx_matches_station_session" ON "public"."matches" ("id", "station_session_id");

-- 2. Extend boards with single-device binding token for instant auto-eviction and pairing
ALTER TABLE "public"."boards"
  ADD COLUMN IF NOT EXISTS "active_device_token" TEXT,
  ADD COLUMN IF NOT EXISTS "active_device_name" TEXT,
  ADD COLUMN IF NOT EXISTS "device_assigned_at" TIMESTAMP WITH TIME ZONE DEFAULT NOW();

CREATE INDEX IF NOT EXISTS "idx_boards_active_device" ON "public"."boards" ("id", "active_device_token");
