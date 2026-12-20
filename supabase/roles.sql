-- ════════════════════════════════════════════════════════════════════════════
--  JB's Team 100 — make yourself Admin (and manage other staff roles)
--
--  Roles live only in your Supabase database, never in the app code.
--
--  HOW TO USE
--   1. Supabase → Authentication → Users → Add user → Create new user
--      (your email + a password, tick "Auto Confirm User").  Skip if it already exists.
--   2. Supabase → SQL Editor → New query → paste this whole file.
--   3. In block 1 below, replace  PUT-YOUR-EMAIL-HERE  with the email you sign in with,
--      and put your name.
--   4. Press Run. At the bottom you should see your email with role ADMIN and active true.
--      If something is missing, the run stops with a message saying exactly what to do.
--   5. On the website: Log in with that email and password.
--
--  Running this file again is safe.
-- ════════════════════════════════════════════════════════════════════════════


-- ── 0. The roles table (one row per staff login) ────────────────────────────
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text not null,
  full_name  text default '',
  role       text not null default 'ADMIN' check (role in ('ADMIN', 'CHAIRMAN', 'MANAGER', 'SECRETARY')),
  active     boolean not null default true,
  created_at timestamptz default now()
);

alter table public.profiles enable row level security;
-- each signed-in person can read only their own row; changes are made here in Supabase
drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles for select to authenticated using (id = auth.uid());

-- the signed-in person's role, or null when they are not active staff
create or replace function public.my_staff_role() returns text
  language sql stable security definer set search_path = public
  as $$ select role from public.profiles where id = auth.uid() and active $$;
grant execute on function public.my_staff_role() to anon, authenticated;

-- used by every admin-only rule (news, website content, uploads)
create or replace function public.is_admin() returns boolean
  language sql stable security definer set search_path = public
  as $$ select public.my_staff_role() is not null $$;
grant execute on function public.is_admin() to anon, authenticated;


-- ── 1. MAKE ME ADMIN ─────────────────────────────────────────────────────────
do $$
declare
  admin_email text := 'PUT-YOUR-EMAIL-HERE';   -- ← the email you sign in with
  admin_name  text := 'Your Name';             -- ← your name
  uid uuid;
begin
  admin_email := lower(trim(admin_email));
  if admin_email = 'put-your-email-here' or admin_email not like '%@%' then
    raise exception 'Put your own email in the line admin_email := ... first.';
  end if;

  select id into uid from auth.users where lower(email) = admin_email;
  if uid is null then
    raise exception 'There is no login for %. Create it first: Authentication → Users → Add user (tick "Auto Confirm User"). Then run this again.', admin_email;
  end if;

  -- the email counts as confirmed (you created this login yourself in Supabase)
  begin
    update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = uid;
  exception when others then
    raise notice 'Could not mark the email as confirmed (%). Confirm it under Authentication → Users.', sqlerrm;
  end;

  insert into public.profiles (id, email, full_name, role, active)
  values (uid, admin_email, admin_name, 'ADMIN', true)
  on conflict (id) do update set email = excluded.email, role = 'ADMIN', active = true,
    full_name = coalesce(nullif(excluded.full_name, 'Your Name'), public.profiles.full_name);
end $$;

-- Check: your email should appear here with role ADMIN, active true and confirmed true
select p.email, p.full_name, p.role, p.active, (u.email_confirmed_at is not null) as confirmed
from public.profiles p join auth.users u on u.id = p.id
order by p.role, p.email;


-- ════════════════════════════════════════════════════════════════════════════
--  EVERYTHING BELOW IS OPTIONAL. Remove the "-- " at the start of the lines to use it,
--  run just those lines, then put the "-- " back.
-- ════════════════════════════════════════════════════════════════════════════

-- ── 2. Add other staff (chairman, manager, secretary) ───────────────────────
--  First create their login: Authentication → Users → Add user (tick Auto Confirm User).
--  Then change the email, name and role below and run these lines:
-- insert into public.profiles (id, email, full_name, role)
-- select id, lower(email), 'Their Name', 'SECRETARY' from auth.users where lower(email) = lower('person@example.com')
-- on conflict (id) do update set role = excluded.role, full_name = excluded.full_name, active = true;
--
--  Or simply edit the rows in Table Editor → profiles (role: ADMIN, CHAIRMAN, MANAGER, SECRETARY).

-- ── 3. Take access away ─────────────────────────────────────────────────────
-- update public.profiles set active = false where email = lower('person@example.com');   -- lock out
-- delete from public.profiles where email = lower('person@example.com');                 -- remove

-- ── 4. Forgotten password: set a new one directly ───────────────────────────
-- update auth.users set encrypted_password = extensions.crypt('NEW-PASSWORD', extensions.gen_salt('bf'))
-- where lower(email) = lower('person@example.com');

-- ── 5. See everyone's role ──────────────────────────────────────────────────
-- select email, full_name, role, active from public.profiles order by role, email;
