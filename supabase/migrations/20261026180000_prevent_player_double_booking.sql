-- Prevent a player from being in two active (calling / in_progress) matches of
-- the same tournament at once. Application-level checks work from stale
-- snapshots under rapid concurrent score entry, so enforce it in the database.

create or replace function public.prevent_player_double_booking()
returns trigger
language plpgsql
as $$
declare
  conflicting_match uuid;
begin
  if new.status not in ('calling', 'in_progress') then
    return new;
  end if;

  -- Only re-validate when the match becomes active or its players change.
  if tg_op = 'UPDATE'
     and old.status in ('calling', 'in_progress')
     and old.player1_id is not distinct from new.player1_id
     and old.player2_id is not distinct from new.player2_id then
    return new;
  end if;

  if new.player1_id is null and new.player2_id is null then
    return new;
  end if;

  -- Serialize concurrent activations within the same tournament so two
  -- transactions cannot both pass the check before either commits.
  perform pg_advisory_xact_lock(hashtextextended('match_double_booking:' || new.tournament_id::text, 0));

  select m.id
    into conflicting_match
    from public.matches m
   where m.tournament_id = new.tournament_id
     and m.id <> new.id
     and m.status in ('calling', 'in_progress')
     and (
       (new.player1_id is not null and new.player1_id in (m.player1_id, m.player2_id))
       or (new.player2_id is not null and new.player2_id in (m.player1_id, m.player2_id))
     )
   limit 1;

  if conflicting_match is not null then
    raise exception 'Player is already in another active match (%)', conflicting_match
      using errcode = '23P01', constraint = 'matches_player_double_booking';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_prevent_player_double_booking on public.matches;
create trigger trg_prevent_player_double_booking
  before insert or update of status, player1_id, player2_id on public.matches
  for each row
  execute function public.prevent_player_double_booking();
