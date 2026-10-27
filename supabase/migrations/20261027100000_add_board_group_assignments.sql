-- Persist organizer's custom "board number -> group number" mapping on the tournament so
-- server-side dispatch, the monitor and every station use the same assignment
-- (previously it only lived in one browser's localStorage).
alter table public.tournaments
  add column if not exists board_group_assignments jsonb not null default '{}'::jsonb;
