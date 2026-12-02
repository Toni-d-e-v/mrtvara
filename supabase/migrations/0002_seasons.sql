-- Mrtvara Liga — sezone
-- Uvijek igraju dvije ekipe. Interne strane 'SPID' i 'BELO' ostaju u bazi
-- (goals.team, match_lineups.team), a SVAKA SEZONA daje tim stranama svoje
-- ime, boju i logo. Igrači se u ekipu dodjeljuju po sezoni.
-- Postojeće utakmice postaju „Sezona 2026” (LIQUI MOLY vs FORMULA).

-- ==================== SEZONE ====================
create table if not exists public.seasons (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  starts_on date not null unique,
  spid_name  text not null,
  spid_color text not null default '#2f6bff' check (spid_color ~* '^#[0-9a-f]{6}$'),
  spid_logo  text,          -- puna slika (wordmark); /putanja ili https URL
  spid_badge text,          -- kvadratni znak za grb; pada na logo
  belo_name  text not null,
  belo_color text not null default '#e23744' check (belo_color ~* '^#[0-9a-f]{6}$'),
  belo_logo  text,
  belo_badge text,
  created_at timestamptz not null default now()
);

create table if not exists public.season_players (
  season_id uuid not null references public.seasons(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  team text not null check (team in ('SPID','BELO')),
  primary key (season_id, player_id)
);
create index if not exists season_players_player_idx on public.season_players(player_id);

-- ==================== UTAKMICA → SEZONA ====================
alter table public.matches
  add column if not exists season_id uuid references public.seasons(id) on delete restrict;
create index if not exists matches_season_idx on public.matches(season_id);

-- Backfill: sve dosadašnje u „Sezona 2026”
do $$
declare
  s_id uuid;
begin
  if not exists (select 1 from public.seasons) then
    insert into public.seasons
      (name, starts_on,
       spid_name, spid_color, spid_logo, spid_badge,
       belo_name, belo_color, belo_logo, belo_badge)
    values
      ('Sezona 2026',
       least(coalesce((select min(match_date) from public.matches), '2026-01-01'), '2026-01-01'),
       'LIQUI MOLY', '#2f6bff', '/logos/liqui-moly.png', null,
       'FORMULA',    '#e23744', '/logos/formula.png',    '/logos/formula-mark.png')
    returning id into s_id;

    update public.matches set season_id = s_id where season_id is null;

    insert into public.season_players (season_id, player_id, team)
    select s_id, p.id, p.team from public.players p
    where p.team in ('SPID','BELO')
    on conflict do nothing;
  end if;
end $$;

alter table public.matches alter column season_id set not null;

-- players.team više se ne koristi (ekipa ide po sezoni u season_players).
-- Stupac ostaje radi sigurnosti; može se obrisati kad nova sezona proradi.
comment on column public.players.team is 'ZASTARJELO — koristi season_players';

-- ==================== RLS ====================
alter table public.seasons enable row level security;
alter table public.season_players enable row level security;

do $$
declare
  t text;
  is_admin text := 'exists (select 1 from public.admins a where a.user_id = (select auth.uid()))';
begin
  foreach t in array array['seasons','season_players'] loop
    execute format('drop policy if exists "read_%1$s" on public.%1$s', t);
    execute format('drop policy if exists "ins_%1$s" on public.%1$s', t);
    execute format('drop policy if exists "upd_%1$s" on public.%1$s', t);
    execute format('drop policy if exists "del_%1$s" on public.%1$s', t);

    execute format('create policy "read_%1$s" on public.%1$s for select to anon, authenticated using (true)', t);
    execute format('create policy "ins_%1$s"  on public.%1$s for insert to authenticated with check (%2$s)', t, is_admin);
    execute format('create policy "upd_%1$s"  on public.%1$s for update to authenticated using (%2$s) with check (%2$s)', t, is_admin);
    execute format('create policy "del_%1$s"  on public.%1$s for delete to authenticated using (%2$s)', t, is_admin);
  end loop;
end $$;

grant select on public.seasons, public.season_players to anon, authenticated;
grant insert, update, delete on public.seasons, public.season_players to authenticated;

-- ==================== VIEW: statistika po sezoni ====================
drop view if exists public.player_stats;

create or replace view public.player_season_stats
with (security_invoker = true) as
with match_results as (
  select
    m.id as match_id,
    m.season_id,
    count(g.id) filter (where g.team = 'SPID') as spid_goals,
    count(g.id) filter (where g.team = 'BELO') as belo_goals
  from public.matches m
  left join public.goals g on g.match_id = m.id
  group by m.id, m.season_id
),
apps as (
  select
    mr.season_id,
    ml.player_id,
    count(*) as appearances,
    count(*) filter (where (ml.team = 'SPID' and mr.spid_goals > mr.belo_goals)
                        or (ml.team = 'BELO' and mr.belo_goals > mr.spid_goals)) as wins,
    count(*) filter (where (ml.team = 'SPID' and mr.spid_goals < mr.belo_goals)
                        or (ml.team = 'BELO' and mr.belo_goals < mr.spid_goals)) as losses,
    count(*) filter (where mr.spid_goals = mr.belo_goals) as draws
  from public.match_lineups ml
  join match_results mr on mr.match_id = ml.match_id
  group by mr.season_id, ml.player_id
),
scored as (
  select m.season_id, g.scorer_id as player_id, count(*) as n
  from public.goals g join public.matches m on m.id = g.match_id
  where g.scorer_id is not null
  group by m.season_id, g.scorer_id
),
assisted as (
  select m.season_id, g.assist_id as player_id, count(*) as n
  from public.goals g join public.matches m on m.id = g.match_id
  where g.assist_id is not null
  group by m.season_id, g.assist_id
),
pairs as (
  select season_id, player_id from public.season_players
  union select season_id, player_id from apps
  union select season_id, player_id from scored
  union select season_id, player_id from assisted
)
select
  pr.season_id,
  p.id   as player_id,
  p.name,
  coalesce(sp.team, 'UNASSIGNED') as team,
  coalesce(a.appearances, 0)::int as appearances,
  coalesce(s.n, 0)::int           as goals,
  coalesce(x.n, 0)::int           as assists,
  coalesce(a.wins, 0)::int        as wins,
  coalesce(a.losses, 0)::int      as losses,
  coalesce(a.draws, 0)::int       as draws
from pairs pr
join public.players p on p.id = pr.player_id
left join public.season_players sp on sp.season_id = pr.season_id and sp.player_id = pr.player_id
left join apps a     on a.season_id = pr.season_id and a.player_id = pr.player_id
left join scored s   on s.season_id = pr.season_id and s.player_id = pr.player_id
left join assisted x on x.season_id = pr.season_id and x.player_id = pr.player_id;

grant select on public.player_season_stats to anon, authenticated;

-- ==================== REALTIME ====================
do $$
begin
  begin execute 'alter publication supabase_realtime add table public.season_players'; exception when duplicate_object then null; end;
end $$;

-- ==================== STORAGE: loga ekipa ====================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('team-logos', 'team-logos', true, 1048576,
        array['image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;

drop policy if exists "team_logos_admin_insert" on storage.objects;
drop policy if exists "team_logos_admin_update" on storage.objects;
drop policy if exists "team_logos_admin_delete" on storage.objects;

create policy "team_logos_admin_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'team-logos'
    and exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy "team_logos_admin_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'team-logos'
    and exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy "team_logos_admin_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'team-logos'
    and exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
