-- Nadgradnja obstoječe baze na v3. Varno zagnati večkrat.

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
