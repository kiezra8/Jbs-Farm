-- ════════════════════════════════════════════════════════════════════════════
--  JB's Team 100 — staff roles (who can sign in to the system)
--
--  Roles live only in your Supabase database, never in the app code.
--  You do NOT need to change anything in this file.
--
--  HOW TO USE
--   1. Supabase → Authentication → Users → Add user → Create new user
--      (your email + a password, tick "Auto Confirm User").  Skip if your login already exists.
--   2. Supabase → SQL Editor → New query → paste this whole file → Run.
--      The result lists every login.
--   3. Supabase → Table Editor → profiles → on YOUR row:
--         role   = ADMIN
--         active = true   (tick it)
--      then Save.
--   4. On the website: Log in with that email and password.
--
--  Every new login gets a row here automatically, switched OFF. Only people you
--  switch on (active = true) can open the system. Running this file again is safe.
-- ════════════════════════════════════════════════════════════════════════════

-- the roles table: one row per login
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text not null default '',
  full_name  text default '',
  role       text not null default 'ADMIN',
  active     boolean not null default false,
  created_at timestamptz default now()
);

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('ADMIN', 'CHAIRMAN', 'MANAGER', 'SECRETARY'));

alter table public.profiles enable row level security;
-- each signed-in person can read only their own row; changes are made here in Supabase
drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles for select to authenticated using (id = auth.uid());

-- a row for every login that already exists (switched off until you tick active)
insert into public.profiles (id, email, full_name)
select u.id, lower(coalesce(u.email, '')), coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', '')
from auth.users u
on conflict (id) do nothing;

-- and a row for every new login from now on
create or replace function public.add_profile_for_new_login() returns trigger
  language plpgsql security definer set search_path = public
  as $$
begin
  -- member logins (email and password sign-up on the website) never get a staff row
  if coalesce(new.raw_user_meta_data ->> 'kind', '') = 'member' then return new; end if;
  insert into public.profiles (id, email, full_name)
  values (new.id, lower(coalesce(new.email, '')), coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists add_profile_for_new_login on auth.users;
create trigger add_profile_for_new_login after insert on auth.users
  for each row execute function public.add_profile_for_new_login();

-- the signed-in person's role, or null when they are not switched on
create or replace function public.my_staff_role() returns text
  language sql stable security definer set search_path = public
  as $$ select role from public.profiles where id = auth.uid() and active $$;
grant execute on function public.my_staff_role() to anon, authenticated;

-- used by every admin-only rule (news, website content, uploads)
create or replace function public.is_admin() returns boolean
  language sql stable security definer set search_path = public
  as $$ select public.my_staff_role() is not null $$;
grant execute on function public.is_admin() to anon, authenticated;

-- logins you create yourself count as confirmed (skipped quietly if Supabase does not allow it)
do $$
begin
  update auth.users set email_confirmed_at = now() where email_confirmed_at is null;
exception when others then
  raise notice 'Could not confirm logins (%). Tick Auto Confirm User when adding a user.', sqlerrm;
end $$;

-- the earlier attempt's table is no longer used
drop table if exists public."staffRoles";

-- Result: every login. Now go to Table Editor → profiles and switch yourself on (step 3).
select p.email, p.role, p.active, (u.email_confirmed_at is not null) as confirmed, u.last_sign_in_at
from public.profiles p join auth.users u on u.id = p.id
order by p.active desc, p.email;


-- ════════════════════════════════════════════════════════════════════════════
--  OPTIONAL (remove the "-- " to use a line, run it, then put the "-- " back)
-- ════════════════════════════════════════════════════════════════════════════
--  Forgotten password — set a new one directly:
-- update auth.users set encrypted_password = extensions.crypt('NEW-PASSWORD', extensions.gen_salt('bf')) where lower(email) = lower('person@example.com');
--
--  Block someone: Table Editor → profiles → untick active.  Roles: ADMIN, CHAIRMAN, MANAGER, SECRETARY.
