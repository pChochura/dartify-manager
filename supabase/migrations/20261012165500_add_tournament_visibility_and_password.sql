alter table public.tournaments
  add column if not exists is_private boolean not null default false,
  add column if not exists password text null;

create index if not exists idx_tournaments_public_listing
  on public.tournaments (status, created_at desc)
  where is_private = false;
