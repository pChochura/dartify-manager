alter table public.tournaments
  add column if not exists auto_assign_boards boolean not null default true,
  add column if not exists board_dispatch_mode text not null default 'dynamic';
