-- Rat Race online play (Supabase project "ratrace", ref tmgawnzgjmkqgtjoesui) - backup Dec 2026
create extension if not exists pgcrypto with schema extensions;
create table public.players (id uuid primary key default gen_random_uuid(), name text not null check (char_length(name) between 2 and 20), name_key text generated always as (lower(btrim(name))) stored unique, pin_hash text not null, pts int not null default 0, badges jsonb not null default '{}'::jsonb, games int not null default 0, wins int not null default 0, streak int not null default 0, last_day date, cpu_games int not null default 0, cpu_wins int not null default 0, fails int not null default 0, locked_until timestamptz, created_at timestamptz not null default now());
create table public.sessions (token text primary key default encode(extensions.gen_random_bytes(24), 'hex'), player_id uuid not null references public.players(id) on delete cascade, created_at timestamptz not null default now());
create table public.rooms (code text primary key check (code ~ '^[A-Z]{5}$'), mode text not null check (mode in ('adult','kids')), status text not null default 'lobby' check (status in ('lobby','playing','over')), host uuid not null references public.players(id), seats jsonb not null default '[]'::jsonb, state jsonb, ver int not null default 0, scored boolean not null default false, public_match boolean not null default false, result jsonb, updated_at timestamptz not null default now(), created_at timestamptz not null default now(), check (pg_column_size(state) < 500000));
create table public.room_secrets (code text primary key references public.rooms(code) on delete cascade, secret jsonb not null); -- dice seed and decks, server only
create table public.queue (player_id uuid primary key references public.players(id) on delete cascade, mode text not null check (mode in ('adult','kids')), room text, created_at timestamptz not null default now());
alter table public.players enable row level security; alter table public.sessions enable row level security; alter table public.rooms enable row level security; alter table public.queue enable row level security; alter table public.room_secrets enable row level security;
create policy "read rooms" on public.rooms for select to anon, authenticated using (true);
alter publication supabase_realtime add table public.rooms;

grant select on public.sessions to service_role; grant select, update on public.rooms to service_role; grant select, insert, update, delete on public.room_secrets to service_role; grant select on public.rooms to anon, authenticated;

-- functions. Game moves are computed by the edge function supabase/functions/play (built with tools/build-server.py)
CREATE OR REPLACE FUNCTION public._code()
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare c text; begin
  loop c := array_to_string(array(select chr(65 + floor(random()*26)::int) from generate_series(1,5)), '');
    exit when not exists (select 1 from rooms where code = c); end loop; return c; end $function$
;

CREATE OR REPLACE FUNCTION public._me(p_token text)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select player_id from sessions where token = p_token $function$
;

CREATE OR REPLACE FUNCTION public._profile(p uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select jsonb_build_object('id',id,'name',name,'pts',pts,'badges',badges,'games',games,'wins',wins,'cpu_games',cpu_games,'cpu_wins',cpu_wins) from players where id = p $function$
;

CREATE OR REPLACE FUNCTION public.rr_bot(p_token text, p_code text, p_add boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := _me(p_token); r rooms; n int;
begin
  select * into r from rooms where code = p_code for update;
  if not found or r.host <> me or r.status <> 'lobby' then return jsonb_build_object('err','רק המארח'); end if;
  if p_add then
    if jsonb_array_length(r.seats) >= 6 then return jsonb_build_object('err','החדר מלא'); end if;
    n := (select count(*) from jsonb_array_elements(r.seats) s where (s->>'bot')::boolean) + 1;
    update rooms set seats = seats || jsonb_build_array(jsonb_build_object('bot', true, 'name', 'מחשב ' || n, 'prof', -1, 'dream', -1)), ver = ver + 1, updated_at = now() where code = p_code;
  else
    update rooms set seats = (select coalesce(jsonb_agg(s order by o), '[]'::jsonb) from jsonb_array_elements(r.seats) with ordinality x(s, o)
      where o <> (select max(o2) from jsonb_array_elements(r.seats) with ordinality y(s2, o2) where (s2->>'bot')::boolean)), ver = ver + 1, updated_at = now() where code = p_code;
  end if;
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION public.rr_create_room(p_token text, p_mode text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := _me(p_token); c text;
begin
  if me is null then return jsonb_build_object('err','צריך להתחבר'); end if;
  c := _code();
  insert into rooms(code, mode, host, seats) values (c, p_mode, me, jsonb_build_array(jsonb_build_object('pid', me, 'name', (select name from players where id = me), 'prof', -1, 'dream', -1)));
  return jsonb_build_object('code', c);
end $function$
;

CREATE OR REPLACE FUNCTION public.rr_join(p_token text, p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := _me(p_token); r rooms;
begin
  if me is null then return jsonb_build_object('err','צריך להתחבר'); end if;
  select * into r from rooms where code = upper(p_code) for update;
  if not found then return jsonb_build_object('err','אין חדר כזה'); end if;
  if exists (select 1 from jsonb_array_elements(r.seats) s where (s->>'pid')::uuid = me) then return jsonb_build_object('code', r.code); end if;
  if r.status <> 'lobby' then return jsonb_build_object('err','המשחק כבר התחיל'); end if;
  if jsonb_array_length(r.seats) >= 6 then return jsonb_build_object('err','החדר מלא'); end if;
  update rooms set seats = seats || jsonb_build_array(jsonb_build_object('pid', me, 'name', (select name from players where id = me), 'prof', -1, 'dream', -1)), ver = ver + 1, updated_at = now() where code = r.code;
  return jsonb_build_object('code', r.code);
end $function$
;

CREATE OR REPLACE FUNCTION public.rr_leaderboard(p_limit integer DEFAULT 50)
 RETURNS TABLE(rank bigint, name text, pts integer, badges jsonb, games integer, wins integer, cpu_games integer, cpu_wins integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select row_number() over (order by pts desc, wins desc, created_at), name, pts, badges, games, wins, cpu_games, cpu_wins from players order by pts desc, wins desc, created_at limit least(p_limit, 200) $function$
;

CREATE OR REPLACE FUNCTION public.rr_login(p_name text, p_pin text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare r players; t text;
begin
  if p_pin !~ '^[0-9]{4}$' then return jsonb_build_object('err','הקוד צריך להיות 4 ספרות'); end if;
  if char_length(btrim(p_name)) < 2 or char_length(btrim(p_name)) > 20 then return jsonb_build_object('err','שם בין 2 ל-20 תווים'); end if;
  select * into r from players where name_key = lower(btrim(p_name));
  if not found then
    insert into players(name, pin_hash) values (btrim(p_name), crypt(p_pin, gen_salt('bf'))) returning * into r;
  else
    if r.locked_until is not null and r.locked_until > now() then return jsonb_build_object('err','יותר מדי ניסיונות. נסו שוב בעוד כמה דקות'); end if;
    if r.pin_hash <> crypt(p_pin, r.pin_hash) then
      update players set fails = fails + 1, locked_until = case when fails + 1 >= 5 then now() + interval '15 minutes' else null end where id = r.id;
      return jsonb_build_object('err','השם תפוס או שהקוד לא נכון');
    end if;
    update players set fails = 0, locked_until = null where id = r.id;
  end if;
  insert into sessions(player_id) values (r.id) returning token into t;
  return jsonb_build_object('token', t, 'me', _profile(r.id));
end $function$
;

CREATE OR REPLACE FUNCTION public.rr_match(p_token text, p_mode text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := _me(p_token); q queue; c text;
begin
  if me is null then return jsonb_build_object('err','צריך להתחבר'); end if;
  select * into q from queue where player_id = me;
  if found and q.room is not null then delete from queue where player_id = me; return jsonb_build_object('code', q.room); end if;
  delete from queue where created_at < now() - interval '3 minutes' and room is null;
  select * into q from queue where mode = p_mode and room is null and player_id <> me order by created_at limit 1 for update skip locked;
  if found then
    c := _code();
    insert into rooms(code, mode, host, seats, public_match) values (c, p_mode, q.player_id, jsonb_build_array(
      jsonb_build_object('pid', q.player_id, 'name', (select name from players where id = q.player_id), 'prof', -1, 'dream', -1),
      jsonb_build_object('pid', me, 'name', (select name from players where id = me), 'prof', -1, 'dream', -1)), true);
    update queue set room = c where player_id = q.player_id;
    delete from queue where player_id = me;
    return jsonb_build_object('code', c);
  end if;
  insert into queue(player_id, mode) values (me, p_mode) on conflict (player_id) do update set mode = excluded.mode, created_at = now(), room = null;
  return jsonb_build_object('wait', true);
end $function$
;

CREATE OR REPLACE FUNCTION public.rr_me(p_token text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select _profile(_me(p_token)) $function$
;

CREATE OR REPLACE FUNCTION public.rr_seat(p_token text, p_code text, p_prof integer, p_dream integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me uuid := _me(p_token);
begin
  update rooms set seats = (select jsonb_agg(case when (s->>'pid')::uuid = me then s || jsonb_build_object('prof', p_prof, 'dream', p_dream) else s end) from jsonb_array_elements(seats) s),
    ver = ver + 1, updated_at = now()
  where code = p_code and status = 'lobby' and exists (select 1 from jsonb_array_elements(seats) s where (s->>'pid')::uuid = me);
  return jsonb_build_object('ok', true);
end $function$
;

CREATE OR REPLACE FUNCTION public.rr_unmatch(p_token text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ delete from queue where player_id = _me(p_token) and room is null $function$
;

CREATE OR REPLACE FUNCTION public.srv_badge(p uuid, k text, n integer)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ update players set pts = pts + n, badges = jsonb_set(badges, array[k], to_jsonb(coalesce((badges->>k)::int, 0) + 1)) where id = p $function$
;

CREATE OR REPLACE FUNCTION public.srv_end(p_pids uuid[], p_winner uuid, p_cpu boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pl players; outl jsonb := '[]'::jsonb;
begin
  if p_cpu then
    update players set cpu_games = cpu_games + 1, cpu_wins = cpu_wins + (case when id = p_winner then 1 else 0 end) where id = any(p_pids);
    return outl;
  end if;
  for pl in select * from players where id = any(p_pids) loop
    if pl.id = p_winner and pl.streak + 1 >= 2 then outl := outl || jsonb_build_array(jsonb_build_object('pid', pl.id, 'key', 'streak', 'pts', 5)); perform srv_badge(pl.id, 'streak', 5); end if;
    if pl.last_day is distinct from current_date then outl := outl || jsonb_build_array(jsonb_build_object('pid', pl.id, 'key', 'daily', 'pts', 5)); perform srv_badge(pl.id, 'daily', 5); end if;
  end loop;
  update players set games = games + 1, wins = wins + (case when id = p_winner then 1 else 0 end),
    streak = case when id = p_winner then streak + 1 else 0 end, last_day = current_date where id = any(p_pids);
  return outl;
end $function$
;

revoke all on function public._me(text), public._profile(uuid), public._code() from anon, authenticated, public;
revoke all on function public.srv_badge(uuid,text,int), public.srv_end(uuid[],uuid,boolean) from public, anon, authenticated;
grant execute on function public.srv_badge(uuid,text,int), public.srv_end(uuid[],uuid,boolean) to service_role;
