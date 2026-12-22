-- Authenticator app (Google Authenticator, Microsoft Authenticator, ...) for members.
-- A member links the app once in their account. If they forget their password, they reset it
-- with their email and the 6-digit code from the app: no email has to arrive.
-- Run after lock_tables.sql. Safe to run again.

create table if not exists app_private.authenticators (
  user_id uuid primary key references auth.users (id) on delete cascade,
  secret bytea not null,
  confirmed boolean not null default false,
  last_counter bigint not null default 0,   -- a code is never accepted twice
  created_at timestamptz not null default now()
);
revoke all on app_private.authenticators from public, anon, authenticated;

-- RFC 6238 time-based code (30 seconds, 6 digits, SHA-1), as every authenticator app makes it
create or replace function app_private.hotp(p_secret bytea, p_counter bigint) returns text
  language plpgsql immutable set search_path = '' as $$
declare h bytea := extensions.hmac(int8send(p_counter), p_secret, 'sha1'); o int;
begin
  o := get_byte(h, 19) & 15;
  return lpad(((((get_byte(h, o) & 127)::bigint << 24) | (get_byte(h, o + 1)::bigint << 16)
               | (get_byte(h, o + 2)::bigint << 8) | get_byte(h, o + 3)) % 1000000)::text, 6, '0');
end $$;

-- The step that matches the code (this one, the one before or after, for a slow clock), or null
create or replace function app_private.totp_step(p_secret bytea, p_code text) returns bigint
  language sql stable set search_path = '' as $$
  select s from generate_series(floor(extract(epoch from now()) / 30)::bigint - 1, floor(extract(epoch from now()) / 30)::bigint + 1) s
  where app_private.hotp(p_secret, s) = regexp_replace(coalesce(p_code, ''), '\D', '', 'g')
  order by s desc limit 1
$$;

create or replace function app_private.base32(p bytea) returns text
  language plpgsql immutable set search_path = '' as $$
declare a text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; bits text := ''; r text := ''; i int;
begin
  for i in 0 .. length(p) - 1 loop bits := bits || get_byte(p, i)::bit(8)::text; end loop;
  while length(bits) % 5 <> 0 loop bits := bits || '0'; end loop;
  for i in 0 .. length(bits) / 5 - 1 loop r := r || substr(a, substring(bits from i * 5 + 1 for 5)::bit(5)::int + 1, 1); end loop;
  return r;
end $$;

-- The email login that belongs to the member logged in with this code
create or replace function app_private.login_of(a public."memberAccounts") returns uuid
  language sql stable set search_path = '' as $$
  select x."authUserId" from public."memberApplications" x
  where a.id is not null and x.status = 'approved' and x."authUserId" is not null
    and (x.id = a."applicationId" or x."memberId" = a."memberId")
  order by x."decidedAt" desc nulls last limit 1
$$;

create or replace function public.member_authenticator(p_code text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare a public."memberAccounts" := app_private.account_for(p_code); r jsonb := app_private.refusal(a); v_uid uuid;
begin
  if r is not null then return r; end if;
  v_uid := app_private.login_of(a);
  if v_uid is null then return jsonb_build_object('login', false); end if;
  return jsonb_build_object('login', true, 'ready', coalesce((select confirmed from app_private.authenticators where user_id = v_uid), false));
end $$;

-- Step 1: a new secret for the app (shown once as a QR code)
create or replace function public.member_authenticator_start(p_code text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare a public."memberAccounts" := app_private.account_for(p_code); r jsonb := app_private.refusal(a); v_uid uuid; v_secret bytea := extensions.gen_random_bytes(20);
begin
  if r is not null then return r; end if;
  v_uid := app_private.login_of(a);
  if v_uid is null then raise exception 'Sign up with your email and a password first.'; end if;
  insert into app_private.authenticators (user_id, secret, confirmed) values (v_uid, v_secret, false)
  on conflict (user_id) do update set secret = excluded.secret, confirmed = false, last_counter = 0, created_at = now();
  return jsonb_build_object('secret', app_private.base32(v_secret), 'email', (select email from auth.users where id = v_uid));
end $$;

-- Step 2: the first code from the app proves it was set up
create or replace function public.member_authenticator_confirm(p_code text, p_otp text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare a public."memberAccounts" := app_private.account_for(p_code); r jsonb := app_private.refusal(a); v_uid uuid; t app_private.authenticators; v_step bigint;
begin
  if r is not null then return r; end if;
  v_uid := app_private.login_of(a);
  select * into t from app_private.authenticators where user_id = v_uid;
  if t.user_id is null then raise exception 'Start again: press Set up.'; end if;
  v_step := app_private.totp_step(t.secret, p_otp);
  if v_step is null then raise exception 'That code is not right. Type the 6 digits the app shows now.'; end if;
  update app_private.authenticators set confirmed = true, last_counter = v_step where user_id = v_uid;
  insert into public."memberActions" (action, reason, "memberId", "memberName", "createdAt")
  values ('Authenticator app linked', 'Set up by the member in their account', a."memberId", a."memberName", now());
  return jsonb_build_object('ready', true);
end $$;

create or replace function public.member_authenticator_remove(p_code text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare a public."memberAccounts" := app_private.account_for(p_code); r jsonb := app_private.refusal(a);
begin
  if r is not null then return r; end if;
  delete from app_private.authenticators where user_id = app_private.login_of(a);
  insert into public."memberActions" (action, reason, "memberId", "memberName", "createdAt")
  values ('Authenticator app removed', 'Removed by the member in their account', a."memberId", a."memberName", now());
  return jsonb_build_object('ready', false);
end $$;

-- Forgot password: email + the app's code + the new password. Few tries, so codes cannot be guessed.
create or replace function public.reset_password_with_authenticator(p_email text, p_otp text, p_password text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare
  v_ip text := app_private.client_ip();
  v_email text := lower(trim(coalesce(p_email, '')));
  v_uid uuid; t app_private.authenticators; v_step bigint;
begin
  if length(coalesce(p_password, '')) < 8 then raise exception 'Choose a password of at least 8 characters.'; end if;
  if (select count(*) from app_private.attempts where ip = v_ip and kind = 'totp' and at > now() - interval '15 minutes') >= 10
     or (select count(*) from app_private.attempts where kind = 'totp' and what = md5(v_email) and at > now() - interval '15 minutes') >= 5 then
    raise exception 'Too many tries. Wait 15 minutes and try again.';
  end if;
  select id into v_uid from auth.users where lower(email) = v_email limit 1;
  select * into t from app_private.authenticators where user_id = v_uid and confirmed;
  v_step := case when t.user_id is null then null else app_private.totp_step(t.secret, p_otp) end;
  if v_step is null or v_step <= t.last_counter then
    insert into app_private.attempts (ip, kind, what) values (v_ip, 'totp', md5(v_email));
    return jsonb_build_object('error', 'wrong');
  end if;
  update app_private.authenticators set last_counter = v_step where user_id = v_uid;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now() where id = v_uid;
  delete from auth.sessions where user_id = v_uid; -- signed out everywhere else
  return jsonb_build_object('ok', true);
end $$;

do $$
declare f text;
begin
  foreach f in array array['member_authenticator(text)', 'member_authenticator_start(text)', 'member_authenticator_confirm(text,text)',
    'member_authenticator_remove(text)', 'reset_password_with_authenticator(text,text,text)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;
