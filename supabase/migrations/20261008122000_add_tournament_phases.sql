alter table public.tournaments
  add column if not exists phases jsonb not null default '[]'::jsonb;

alter table public.matches
  add column if not exists phase_index integer not null default 0,
  add column if not exists group_number integer,
  add column if not exists game_mode text,
  add column if not exists legs_to_win integer,
  add column if not exists next_loser_match_id uuid references public.matches(id) on delete set null,
  add column if not exists next_loser_match_slot integer;

update public.matches as m
set game_mode = t.game_mode,
    legs_to_win = t.legs_to_win
from public.tournaments as t
where m.tournament_id = t.id
  and (m.game_mode is null or m.legs_to_win is null);

create unique index if not exists matches_tournament_phase_round_order_key
  on public.matches (tournament_id, phase_index, round, match_order);
