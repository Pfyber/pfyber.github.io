-- Startup Simulator 2027 · shema za Supabase
-- Zaženi celotno datoteko v Supabase → SQL Editor → New query → Run.
-- Pred tem: Authentication → Sign In / Providers → vklopi "Allow anonymous sign-ins".

create extension if not exists pgcrypto;

-- ============ TABELE ============

create table if not exists rooms (
  code        text primary key check (code ~ '^[A-Z0-9]{4}$'),
  host_id     uuid not null default auth.uid(),
  phase       text not null default 'lobby',
  step        int  not null default 0,
  ends_at     timestamptz,
  data        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create table if not exists players (
  room       text not null references rooms(code) on delete cascade,
  id         uuid not null default auth.uid(),
  answers    jsonb not null default '{}'::jsonb,
  bids       jsonb not null default '{}'::jsonb,
  scenes     text[] not null default '{}',
  invest     jsonb not null default '{}'::jsonb,
  group_no   int,
  joined_at  timestamptz not null default now(),
  primary key (room, id)
);

create table if not exists problems (
  id          uuid primary key default gen_random_uuid(),
  room        text not null references rooms(code) on delete cascade,
  author      uuid not null default auth.uid(),
  cat         text not null,
  body        text not null check (char_length(body) between 3 and 220),
  created_at  timestamptz not null default now()
);

create table if not exists problem_votes (
  problem_id  uuid not null references problems(id) on delete cascade,
  room        text not null references rooms(code) on delete cascade,
  voter       uuid not null default auth.uid(),
  primary key (problem_id, voter)
);

create table if not exists ideas (
  id          uuid primary key default gen_random_uuid(),
  room        text not null references rooms(code) on delete cascade,
  author      uuid not null default auth.uid(),
  problem_id  uuid references problems(id) on delete set null,
  kind        text not null default 'free',
  parent      uuid,
  meta        jsonb not null default '{}'::jsonb,
  body        text not null check (char_length(body) between 3 and 220),
  created_at  timestamptz not null default now()
);

create table if not exists idea_votes (
  idea_id  uuid not null references ideas(id) on delete cascade,
  room     text not null references rooms(code) on delete cascade,
  voter    uuid not null default auth.uid(),
  primary key (idea_id, voter)
);

create table if not exists groups (
  room      text not null references rooms(code) on delete cascade,
  no        int  not null,
  members   uuid[] not null,
  ambition  int  not null default 1,
  name      text,
  seed      text,
  info      jsonb not null default '{}'::jsonb,
  canvas    jsonb not null default '{}'::jsonb,
  primary key (room, no)
);

create table if not exists group_items (
  id          uuid primary key default gen_random_uuid(),
  room        text not null references rooms(code) on delete cascade,
  group_no    int  not null,
  kind        text not null,
  author      uuid not null default auth.uid(),
  body        text not null check (char_length(body) between 1 and 160),
  created_at  timestamptz not null default now()
);

create table if not exists group_votes (
  item_id   uuid not null references group_items(id) on delete cascade,
  room      text not null references rooms(code) on delete cascade,
  group_no  int  not null,
  voter     uuid not null default auth.uid(),
  primary key (item_id, voter)
);

-- Nadgradnja obstoječe baze (v1 → v2). Varno zagnati večkrat.
alter table rooms add column if not exists data jsonb not null default '{}'::jsonb;
alter table players add column if not exists scenes text[] not null default '{}';
alter table players add column if not exists invest jsonb not null default '{}'::jsonb;
alter table ideas add column if not exists kind text not null default 'free';
alter table ideas add column if not exists parent uuid;
alter table ideas add column if not exists meta jsonb not null default '{}'::jsonb;
alter table groups add column if not exists canvas jsonb not null default '{}'::jsonb;
alter table group_items drop constraint if exists group_items_kind_check;
alter table group_items add constraint group_items_kind_check check (kind in ('problem', 'idea', 'name', 'who', 'today', 'mvp', 'pay'));

create index if not exists problems_room on problems(room);
create index if not exists ideas_room on ideas(room);
create index if not exists pv_room on problem_votes(room);
create index if not exists iv_room on idea_votes(room);
create index if not exists gi_room on group_items(room, group_no);
create index if not exists gv_room on group_votes(room, group_no);

-- ============ POMOŽNE FUNKCIJE ============

create or replace function is_host(r text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from rooms where code = r and host_id = auth.uid());
$$;

create or replace function is_member(r text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from players where room = r and id = auth.uid());
$$;

create or replace function my_group(r text) returns int
language sql stable security definer set search_path = public as $$
  select group_no from players where room = r and id = auth.uid();
$$;

-- Igralec ne more sam spremeniti svoje skupine.
create or replace function guard_group_no() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.group_no is distinct from old.group_no and not is_host(new.room) then
    raise exception 'group_no lahko nastavi samo gostitelj';
  end if;
  return new;
end $$;

drop trigger if exists players_guard on players;
create trigger players_guard before update on players
  for each row execute function guard_group_no();

-- Največ 3 glasovi za »najslabšo idejo« na osebo.
create or replace function guard_idea_votes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from idea_votes where room = new.room and voter = new.voter) >= 3 then
    raise exception 'največ 3 glasovi';
  end if;
  return new;
end $$;

drop trigger if exists idea_votes_guard on idea_votes;
create trigger idea_votes_guard before insert on idea_votes
  for each row execute function guard_idea_votes();

-- ============ RLS ============

alter table rooms enable row level security;
alter table players enable row level security;
alter table problems enable row level security;
alter table problem_votes enable row level security;
alter table ideas enable row level security;
alter table idea_votes enable row level security;
alter table groups enable row level security;
alter table group_items enable row level security;
alter table group_votes enable row level security;

-- rooms
drop policy if exists rooms_read on rooms;
create policy rooms_read on rooms for select to authenticated using (true);
drop policy if exists rooms_insert on rooms;
create policy rooms_insert on rooms for insert to authenticated with check (host_id = auth.uid());
drop policy if exists rooms_update on rooms;
create policy rooms_update on rooms for update to authenticated using (host_id = auth.uid());

-- players: vidiš samo sebe, gostitelj vidi vse
drop policy if exists players_read on players;
create policy players_read on players for select to authenticated
  using (id = auth.uid() or is_host(room));
drop policy if exists players_insert on players;
create policy players_insert on players for insert to authenticated
  with check (id = auth.uid() and group_no is null);
drop policy if exists players_update on players;
create policy players_update on players for update to authenticated
  using (id = auth.uid() or is_host(room));

-- problems in ideas: berejo vsi v sobi, pišeš samo kot ti
drop policy if exists problems_read on problems;
create policy problems_read on problems for select to authenticated
  using (is_member(room) or is_host(room));
drop policy if exists problems_insert on problems;
create policy problems_insert on problems for insert to authenticated
  with check (author = auth.uid() and is_member(room));

drop policy if exists ideas_read on ideas;
create policy ideas_read on ideas for select to authenticated
  using (is_member(room) or is_host(room));
drop policy if exists ideas_insert on ideas;
create policy ideas_insert on ideas for insert to authenticated
  with check (author = auth.uid() and is_member(room));

-- glasovi: vidiš svoje, gostitelj vidi vse
drop policy if exists pv_read on problem_votes;
create policy pv_read on problem_votes for select to authenticated
  using (voter = auth.uid() or is_host(room));
drop policy if exists pv_insert on problem_votes;
create policy pv_insert on problem_votes for insert to authenticated
  with check (voter = auth.uid() and is_member(room));

drop policy if exists iv_read on idea_votes;
create policy iv_read on idea_votes for select to authenticated
  using (voter = auth.uid() or is_host(room));
drop policy if exists iv_insert on idea_votes;
create policy iv_insert on idea_votes for insert to authenticated
  with check (voter = auth.uid() and is_member(room));
drop policy if exists iv_delete on idea_votes;
create policy iv_delete on idea_votes for delete to authenticated
  using (voter = auth.uid());

-- skupine: član vidi samo svojo, gostitelj vse
drop policy if exists groups_read on groups;
create policy groups_read on groups for select to authenticated
  using (is_host(room) or no = my_group(room));
drop policy if exists groups_write on groups;
create policy groups_write on groups for all to authenticated
  using (is_host(room)) with check (is_host(room));

drop policy if exists gi_read on group_items;
create policy gi_read on group_items for select to authenticated
  using (is_host(room) or group_no = my_group(room));
drop policy if exists gi_insert on group_items;
create policy gi_insert on group_items for insert to authenticated
  with check (author = auth.uid() and group_no = my_group(room));

drop policy if exists gi_insert_host on group_items;
create policy gi_insert_host on group_items for insert to authenticated
  with check (is_host(room));

drop policy if exists gv_read on group_votes;
create policy gv_read on group_votes for select to authenticated
  using (is_host(room) or group_no = my_group(room));
drop policy if exists gv_insert on group_votes;
create policy gv_insert on group_votes for insert to authenticated
  with check (
    voter = auth.uid()
    and group_no = my_group(room)
    and exists (select 1 from group_items i where i.id = item_id and i.group_no = group_votes.group_no and i.room = group_votes.room)
  );
drop policy if exists gv_delete on group_votes;
create policy gv_delete on group_votes for delete to authenticated
  using (voter = auth.uid());

-- ============ DOSTOP DO API ============
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on rooms, players, problems, problem_votes, ideas, idea_votes, groups, group_items, group_votes to authenticated;

-- ============ v3: MODERIRANJE IN NOV POTEK ============
alter table rooms add column if not exists locked boolean not null default false;
alter table group_items drop constraint if exists group_items_kind_check;
alter table group_items add constraint group_items_kind_check check (kind in ('problem', 'idea', 'name', 'who', 'today', 'mvp', 'pay'));

-- Odstranjeni telefoni (ne morejo nazaj v isto sobo).
create table if not exists bans (
  room        text not null references rooms(code) on delete cascade,
  id          uuid not null,
  created_at  timestamptz not null default now(),
  primary key (room, id)
);
-- Skrivni ključ gostitelja za povezavo admin strani na telefonu.
create table if not exists host_keys (
  host  uuid primary key default auth.uid(),
  key   uuid not null default gen_random_uuid()
);
create table if not exists host_admins (
  host  uuid not null,
  id    uuid not null,
  primary key (host, id)
);
alter table bans enable row level security;
alter table host_keys enable row level security;
alter table host_admins enable row level security;

-- Gostitelj = projektor ali povezan admin telefon.
create or replace function is_host(r text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from rooms where code = r and (
      host_id = auth.uid()
      or exists (select 1 from host_admins a where a.host = rooms.host_id and a.id = auth.uid())
    )
  );
$$;

create or replace function can_join(r text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from rooms where code = r and not locked)
     and not exists (select 1 from bans where room = r and id = auth.uid());
$$;

create or replace function claim_admin(h uuid, k uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not exists (select 1 from host_keys where host = h and key = k) then return false; end if;
  insert into host_admins (host, id) values (h, auth.uid()) on conflict do nothing;
  return true;
end $$;

-- Odstrani igralca: prepoved vrnitve + izbris vsega, kar je napisal.
create or replace function kick_player(r text, p uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_host(r) then raise exception 'samo gostitelj'; end if;
  insert into bans (room, id) values (r, p) on conflict do nothing;
  delete from problem_votes where room = r and voter = p;
  delete from idea_votes where room = r and voter = p;
  delete from group_votes where room = r and voter = p;
  delete from group_items where room = r and author = p;
  delete from ideas where room = r and author = p;
  delete from problems where room = r and author = p;
  update groups set members = array_remove(members, p) where room = r;
  delete from players where room = r and id = p;
end $$;

revoke execute on function claim_admin(uuid, uuid), kick_player(text, uuid) from public, anon;
grant execute on function claim_admin(uuid, uuid), kick_player(text, uuid) to authenticated;

drop policy if exists bans_read on bans;
create policy bans_read on bans for select to authenticated using (id = auth.uid() or is_host(room));
drop policy if exists bans_delete on bans;
create policy bans_delete on bans for delete to authenticated using (is_host(room));
drop policy if exists hk_own on host_keys;
create policy hk_own on host_keys for all to authenticated using (host = auth.uid()) with check (host = auth.uid());
drop policy if exists ha_read on host_admins;
create policy ha_read on host_admins for select to authenticated using (id = auth.uid() or host = auth.uid());

drop policy if exists rooms_update on rooms;
create policy rooms_update on rooms for update to authenticated using (is_host(code));
drop policy if exists players_insert on players;
create policy players_insert on players for insert to authenticated
  with check (id = auth.uid() and group_no is null and can_join(room));
drop policy if exists problems_delete on problems;
create policy problems_delete on problems for delete to authenticated using (is_host(room));
drop policy if exists ideas_delete on ideas;
create policy ideas_delete on ideas for delete to authenticated using (is_host(room));
drop policy if exists gi_delete on group_items;
create policy gi_delete on group_items for delete to authenticated using (is_host(room));

grant select, delete on bans to authenticated;
grant select, insert on host_keys to authenticated;
grant select on host_admins to authenticated;

-- ============ REALTIME ============
-- Telefoni poslušajo spremembe sobe (faza, korak, časovnik) in svoje vrstice.
do $$
begin
  begin alter publication supabase_realtime add table rooms; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table players; exception when duplicate_object then null; end;
end $$;
