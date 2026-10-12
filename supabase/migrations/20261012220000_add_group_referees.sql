alter table public.matches
  add column if not exists referee_id uuid references public.players(id) on delete set null;

alter table public.tournaments
  add column if not exists has_group_referees boolean not null default true;

create index if not exists idx_matches_referee_id
  on public.matches(referee_id);
