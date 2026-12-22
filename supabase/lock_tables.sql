-- ════════════════════════════════════════════════════════════════════════════
--  JB's Team 100 — lock the SACCO, member, chat and farm tables
--
--  After this file:
--    * only signed-in staff (profiles → active) can read or change these tables;
--    * a member reaches only their own records, through the functions below,
--      by giving their member number;
--    * members order deposits, withdrawals and shares in the chat, and balances change
--      only when the admin confirms;
--    * one person's records from different financial years share one "personId".
--
--  HOW TO USE:  Supabase → SQL Editor → New query → paste this whole file → Run.
--  Then upload the new website straight away: the old one cannot open member
--  accounts once the tables are locked.
--  Nothing is deleted. Running it again is safe. If anything fails, nothing changes.
-- ════════════════════════════════════════════════════════════════════════════
begin;

-- Stop here if locking would shut the admin out
do $$
begin
  if to_regprocedure('public.is_admin()') is null then
    raise exception 'Run roles.sql first. Nothing was changed.';
  end if;
  if not exists (select 1 from public.profiles where active) then
    raise exception 'No staff login is switched on. Table Editor > profiles: tick active on your row, then run this again. Nothing was changed.';
  end if;
end $$;

-- ─── Helpers (this schema is not reachable from the website) ────────────────
create schema if not exists app_private;
revoke all on schema app_private from public, anon, authenticated;

create table if not exists app_private.attempts (
  ip text not null, kind text not null, what text not null default '', at timestamptz not null default now()
);
create index if not exists attempts_idx on app_private.attempts (ip, kind, at);

create or replace function app_private.client_ip() returns text language sql stable set search_path = '' as $$
  select coalesce(h ->> 'cf-connecting-ip', split_part(h ->> 'x-forwarded-for', ',', 1), '')
  from (select nullif(current_setting('request.headers', true), '')::json as h) s
$$;

create or replace function app_private.name_words(p text) returns text[] language sql immutable set search_path = '' as $$
  select coalesce(array_agg(w order by w), '{}')
  from regexp_split_to_table(regexp_replace(upper(coalesce(p, '')), '[^A-Z\s]', ' ', 'g'), '\s+') as w
  where length(w) > 1 and w not in ('MR', 'MRS', 'MS', 'DR', 'AND')
$$;
create or replace function app_private.name_key(p text) returns text language sql immutable set search_path = '' as $$
  select array_to_string(app_private.name_words(p), ' ')
$$;
create or replace function app_private.names_agree(a text, b text) returns boolean language sql immutable set search_path = '' as $$
  select count(*) >= 2 from (
    select unnest(app_private.name_words(a)) intersect select unnest(app_private.name_words(b))) s
$$;
create or replace function app_private.phone_key(p text) returns text language sql immutable set search_path = '' as $$
  select right(regexp_replace(coalesce(p, ''), '\D', '', 'g'), 9)
$$;

-- ─── One person, several financial years ────────────────────────────────────
-- To join two records by hand: Table Editor → saccoMembers → give both the same personId.
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'saccoMembers' and column_name = 'personId') then
    return; -- already linked; keep any changes made since
  end if;
  alter table public."saccoMembers" add column "personId" text;

  -- the same names (in any order) in different financial years
  update public."saccoMembers" m set "personId" = g.person
  from (select app_private.name_key(name) as k, min(id::text) as person
        from public."saccoMembers" where "sheetSource" like 'Financial Year%' group by 1) g
  where m."sheetSource" like 'Financial Year%' and app_private.name_key(m.name) = g.k;
  update public."saccoMembers" set "personId" = id::text where "personId" is null;

  -- the same person spelled differently from one year to the next (checked one by one)
  update public."saccoMembers" m set "personId" = keep."personId"
  from (values
    ('08c986de-95b0-40d3-8946-80196849ee27', 'b792f7de-3503-4349-8c39-b3edd3baa56a'),
    ('33abf064-191b-4925-88e2-902102ab5e91', 'afe2aefe-3908-41d8-881b-b4005a7bc054'),
    ('3951dd75-77ff-4285-8212-a7221aab638b', '59e0853e-e931-4d66-8da9-100cd0918767'),
    ('ee73cdce-18b2-449c-8cd4-3b26030ab53f', '43815439-2a5b-4008-8d32-000026d88c16'),
    ('f66e1028-bcd5-4be3-8dae-daf90e76f0fc', 'b40671dc-f2df-4791-8ef8-0bbae886a017'),
    ('9576bbe9-6b7c-4305-8ea2-558a2f9ec960', '979c86cd-2bc4-4cf9-8536-6994d65f145c'),
    ('aa3e1240-e6db-4b02-8ecf-451ee291edb0', 'ab3b55eb-646a-4905-8f2b-2123b43d260c'),
    ('e895b2b7-885a-4882-87fe-4bdd826a22cf', 'cb4b7342-ddf9-41d2-8955-4502e692fa3d')
  ) as l(other, main)
  join public."saccoMembers" keep on keep.id::text = l.main
  join public."saccoMembers" o on o.id::text = l.other
  where m."personId" = o."personId";
end $$;
create index if not exists idx_sacco_members_person on public."saccoMembers" ("personId");

-- A record added later joins the same person's other years, or starts a new person
create or replace function app_private.set_person() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare v_people text[];
begin
  if new."personId" is not null then return new; end if;
  if new."sheetSource" like 'Financial Year%' then
    select array_agg(distinct m."personId") into v_people
    from public."saccoMembers" m
    where m."sheetSource" like 'Financial Year%' and m."sheetSource" <> new."sheetSource" and m.id <> new.id
      and app_private.name_key(m.name) = app_private.name_key(new.name)
      and (app_private.phone_key(m.phone) = '' or app_private.phone_key(new.phone) = ''
           or app_private.phone_key(m.phone) = app_private.phone_key(new.phone));
  end if;
  new."personId" := case when cardinality(v_people) = 1 then v_people[1] else new.id::text end;
  return new;
end $$;
drop trigger if exists set_person on public."saccoMembers";
create trigger set_person before insert on public."saccoMembers" for each row execute function app_private.set_person();

-- Every record id of the person behind one record
create or replace function app_private.person_ids(p_member text) returns text[] language sql stable set search_path = '' as $$
  select coalesce(array_agg(o.id::text order by o."sheetSource", o.id), '{}')
  from public."saccoMembers" m
  join public."saccoMembers" o on o.id = m.id or o."personId" = m."personId"
  where m.id::text = p_member
$$;

-- Which person a name in a shared investment means. A shorter name ("ROSETTE MAGEZI" for
-- "MUKASA JOHN PAUL") counts only when exactly one member fits it.
create or replace function app_private.person_named(p_name text) returns text language sql stable set search_path = '' as $$
  with w as (select app_private.name_words(p_name) as words),
  hits as (
    select m."personId", app_private.name_words(m.name) = w.words as exact
    from public."saccoMembers" m, w
    where m."sheetSource" like 'Financial Year%' and cardinality(w.words) >= 2 and w.words <@ app_private.name_words(m.name))
  select case when count(distinct "personId") filter (where exact) = 1 then min("personId") filter (where exact)
              when count(distinct "personId") = 1 then min("personId") end
  from hits
$$;

-- Phase and pioneer rows of a person, including one held with a partner ("A & B")
create or replace function app_private.person_investments(p_ids text[]) returns setof public."saccoInvestors"
  language plpgsql stable set search_path = '' as $$
declare person text; words text[];
begin
  select min(m."personId"), array_agg(distinct w) into person, words
  from public."saccoMembers" m, unnest(app_private.name_words(m.name)) w where m.id::text = any (p_ids);
  return query select i.* from public."saccoInvestors" i
  where i."memberId"::text = any (p_ids)
     or case when i.name like '% & %' then exists (
          select 1 from unnest(string_to_array(i.name, ' & ')) n
          where case when app_private.name_words(n) <@ words then app_private.person_named(n) = person else false end) else false end;
end $$;

-- ─── Member number check. Wrong numbers are counted so they cannot be guessed ──
-- A member who signs in with email and password is tied to that login here
alter table public."memberAccounts" add column if not exists "authUserId" uuid unique;
alter table public."memberApplications" add column if not exists "authUserId" uuid;

-- The email login that belongs to a member account (set when they add one, or from their sign-up)
create or replace function app_private.login_of(a public."memberAccounts") returns uuid
  language sql stable set search_path = '' as $$
  select coalesce(a."authUserId", (
    select x."authUserId" from public."memberApplications" x
    where a.id is not null and x.status = 'approved' and x."authUserId" is not null
      and (x.id = a."applicationId" or x."memberId" = a."memberId")
    order by x."decidedAt" desc nulls last limit 1))
$$;

-- After an email sign-in the device keeps a private sign-in key ("S-..."), never the member code.
-- Only a fingerprint (hash) of the key is stored.
create table if not exists app_private.member_sessions (
  token_hash bytea primary key,
  account_id uuid not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now()
);
create index if not exists member_sessions_account on app_private.member_sessions (account_id);
revoke all on app_private.member_sessions from public, anon, authenticated;

create or replace function app_private.account_for(p_code text) returns public."memberAccounts"
  language plpgsql set search_path = '' as $$
declare
  v_ip text := app_private.client_ip();
  v_raw text := trim(coalesce(p_code, ''));
  v_code text := 'JBS-' || regexp_replace(regexp_replace(upper(coalesce(p_code, '')), '[^A-Z0-9]', '', 'g'), '^JBS', '');
  v_hash bytea;
  a public."memberAccounts";
begin
  -- A sign-in key from an email sign-in (too long to guess, so not counted as a try)
  if v_raw like 'S-%' then
    v_hash := extensions.digest(v_raw, 'sha256');
    select m.* into a from app_private.member_sessions s join public."memberAccounts" m on m.id = s.account_id
      where s.token_hash = v_hash and s.last_used_at > now() - interval '180 days';
    if a.id is not null then
      update app_private.member_sessions set last_used_at = now() where token_hash = v_hash and last_used_at < now() - interval '1 day';
    end if;
    return a;
  end if;
  -- A member code: 3 wrong tries, then wait
  if (select count(*) from app_private.attempts
      where ip = v_ip and kind = 'code' and at > now() - interval '15 minutes') >= 3 then
    raise exception 'Too many wrong member codes. Wait 15 minutes and try again.';
  end if;
  select * into a from public."memberAccounts" where "accessCode" = v_code;
  if a.id is null then
    delete from app_private.attempts where at < now() - interval '1 day';
    insert into app_private.attempts (ip, kind, what) values (v_ip, 'code', md5(v_code));
    return a;
  end if;
  -- Once the member has an email and password, the code alone no longer opens the account
  if app_private.login_of(a) is not null then
    raise exception 'This account now signs in with email and password. Use Sign in with your email instead of the member code.';
  end if;
  return a;
end $$;

-- null when the number may be used, otherwise what to tell the website
create or replace function app_private.refusal(a public."memberAccounts") returns jsonb language sql immutable set search_path = '' as $$
  select case
    when a.id is null then jsonb_build_object('error', 'not_found')
    when a.status <> 'active' then jsonb_build_object('error', 'inactive', 'reason', coalesce(a."statusReason", '')) end
$$;
create or replace function app_private.account_json(a public."memberAccounts") returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('account', jsonb_build_object('id', a.id, 'memberId', a."memberId", 'memberName', a."memberName", 'accessCode', a."accessCode", 'status', a.status))
$$;

-- The account plus a new sign-in key for this device
create or replace function app_private.signed_in(a public."memberAccounts") returns jsonb
  language plpgsql set search_path = '' as $$
declare v_token text := 'S-' || encode(extensions.gen_random_bytes(24), 'hex');
begin
  insert into app_private.member_sessions (token_hash, account_id) values (extensions.digest(v_token, 'sha256'), a.id);
  delete from app_private.member_sessions where account_id = a.id and last_used_at < now() - interval '180 days';
  return jsonb_set(app_private.account_json(a), '{account,token}', to_jsonb(v_token));
end $$;

-- ─── Deposits, withdrawals and share purchases ordered in the chat ──────────
-- deposit:     new (admin sends where to pay) → pay (member pays, sends the transaction ID) → check → done
--              cash starts at check
-- withdrawal:  check → paid (admin sent the money) → done (member received it)
-- transfer:    check → done  (savings moved into shares)
-- Any open order can also end as rejected (by the admin, with a reason) or cancelled (by the member).
-- Balances change only when the admin confirms, all together or not at all.
create table if not exists public."memberOrders" (
  id uuid primary key default gen_random_uuid(),
  "memberId" uuid not null,
  "memberName" text not null default '',
  kind text not null check (kind in ('deposit', 'withdrawal', 'transfer')),
  purpose text not null check (purpose in ('savings', 'shares', 'phase', 'fee')),
  amount bigint not null check (amount > 0),
  method text not null default '',
  "recordId" text,
  "investmentId" text,
  label text not null default '',
  destination text not null default '',
  note text not null default '',
  "payTo" text not null default '',
  tid text not null default '',
  status text not null check (status in ('new', 'pay', 'check', 'paid', 'done', 'rejected', 'cancelled')),
  reason text not null default '',
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  "confirmedAt" timestamptz
);
create index if not exists idx_orders_member on public."memberOrders" ("memberId", "createdAt");
create unique index if not exists idx_orders_deposit_tid on public."memberOrders" (upper(tid))
  where kind = 'deposit' and tid <> '' and status not in ('rejected', 'cancelled');
alter table public."chatMessages" add column if not exists "orderId" uuid;

create or replace function app_private.ugx(n numeric) returns text language sql immutable set search_path = '' as $$
  select 'UGX ' || trim(to_char(n, 'FM999,999,999,999,990'))
$$;
create or replace function app_private.say(p_member uuid, p_order uuid, p_sender text, p_body text) returns void language sql set search_path = '' as $$
  insert into public."chatMessages" ("memberId", "orderId", sender, body, "readByAdmin", "readByMember", "createdAt")
  values (p_member, p_order, p_sender, p_body, p_sender = 'admin', p_sender = 'member', clock_timestamp())
$$;

-- What can be withdrawn from each of a person's accounts
create or replace function app_private.withdrawable(p_ids text[]) returns table (id text, amount numeric) language sql stable set search_path = '' as $$
  select m.id::text, greatest(0, least(coalesce(m.withdrawable, 0), coalesce((select sum(s."savingAmount") from public."saccoSavings" s where s."memberId"::text = m.id::text), 0)))
  from public."saccoMembers" m where m.id::text = any (p_ids)
$$;
-- The same, less withdrawals already asked for
create or replace function app_private.can_withdraw(p_member uuid, p_ids text[]) returns numeric language sql stable set search_path = '' as $$
  select greatest(0, coalesce((select sum(w.amount) from app_private.withdrawable(p_ids) w), 0)
    - coalesce((select sum(o.amount) from public."memberOrders" o where o."memberId" = p_member and o.kind = 'withdrawal' and o.status = 'check'), 0))
$$;
create or replace function app_private.orders_json(p_member uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(o) - 'memberName' order by o."createdAt"), '[]')
  from (select * from public."memberOrders" where "memberId" = p_member order by "createdAt" desc limit 200) o
$$;

create or replace function public.member_order_place(p_code text, p_order jsonb) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare
  a public."memberAccounts" := app_private.account_for(p_code); r jsonb := app_private.refusal(a);
  ids text[]; o public."memberOrders"; inv public."saccoInvestors"; v_free numeric; v_year text;
begin
  if r is not null then return r; end if;
  perform pg_advisory_xact_lock(hashtext('order' || a."memberId"::text));
  ids := app_private.person_ids(a."memberId"::text);
  o.id := gen_random_uuid(); o."memberId" := a."memberId"; o."memberName" := coalesce(a."memberName", '');
  o.kind := p_order ->> 'kind';
  o.purpose := case o.kind when 'withdrawal' then 'savings' when 'transfer' then 'shares' else p_order ->> 'purpose' end;
  o.method := case when o.kind = 'transfer' then 'Savings' else coalesce(p_order ->> 'method', '') end;
  o.note := left(trim(coalesce(p_order ->> 'note', '')), 300);
  o.destination := case when o.kind = 'withdrawal' and o.method <> 'Cash' then left(trim(coalesce(p_order ->> 'destination', '')), 200) else '' end;
  o."payTo" := ''; o.tid := ''; o.reason := ''; o.label := ''; o."createdAt" := now(); o."updatedAt" := now();
  if coalesce(o.kind, '') not in ('deposit', 'withdrawal', 'transfer') or coalesce(o.purpose, '') not in ('savings', 'shares', 'phase', 'fee') then
    raise exception 'Choose what the money is for.';
  end if;
  if coalesce(p_order ->> 'amount', '') !~ '^[1-9]\d{3,9}$' then raise exception 'Enter an amount of at least UGX 1,000, in whole shillings.'; end if;
  o.amount := (p_order ->> 'amount')::bigint;
  if o.kind <> 'transfer' and o.method not in ('MTN Mobile Money', 'Airtel Money', 'Bank', 'Cash') then raise exception 'Choose how the money will be paid.'; end if;
  if (select count(*) from public."memberOrders" x where x."memberId" = a."memberId" and x.status in ('new', 'pay', 'check')) >= 10 then
    raise exception 'You already have 10 open orders. Finish or cancel one first.';
  end if;

  if o.kind = 'withdrawal' then
    if o.method <> 'Cash' and length(o.destination) < 5 then raise exception 'Enter the number or account to send the money to.'; end if;
    if length(o.note) < 3 then raise exception 'Write the reason for the withdrawal.'; end if;
    v_free := app_private.can_withdraw(a."memberId", ids);
    if o.amount > v_free then raise exception 'You can withdraw up to %.', app_private.ugx(v_free); end if;
    o.label := 'savings'; o.status := 'check';
  elsif o.purpose = 'phase' then
    select i.* into inv from app_private.person_investments(ids) i where i.id::text = p_order ->> 'investmentId' and i."investmentPhase" <> 'Pioneer';
    if inv.id is null then raise exception 'Choose the phase you are paying for.'; end if;
    v_free := greatest(0, coalesce(inv."programAmount", 0) - coalesce(inv."investmentAmount", 0));
    if o.amount > v_free then raise exception 'Only % is left to pay on this phase.', app_private.ugx(v_free); end if;
    o."investmentId" := inv.id::text; o."recordId" := a."memberId"::text;
    o.label := trim(coalesce(inv."investmentPhase", '') || ' ' || coalesce(inv."investorType", ''));
  else
    o."recordId" := coalesce(nullif(p_order ->> 'recordId', ''), a."memberId"::text);
    if not o."recordId" = any (ids) then raise exception 'Choose one of your own accounts.'; end if;
    if o.purpose = 'shares' and o.amount % 100000 <> 0 then raise exception 'One share is UGX 100,000. Enter a whole number of shares.'; end if;
    select coalesce(m."sheetSource", '') into v_year from public."saccoMembers" m where m.id::text = o."recordId";
    o.label := case o.purpose when 'shares' then (o.amount / 100000) || case when o.amount = 100000 then ' share' else ' shares' end
                              when 'fee' then 'membership fee' else 'savings' end
      || case when cardinality(ids) > 1 and v_year <> '' then ', ' || v_year else '' end;
    if o.kind = 'transfer' then
      select coalesce(sum(s."savingAmount"), 0) into v_free from public."saccoSavings" s where s."memberId"::text = o."recordId";
      v_free := v_free - coalesce((select sum(x.amount) from public."memberOrders" x where x."memberId" = a."memberId" and x.status = 'check'
        and (x.kind = 'withdrawal' or (x.kind = 'transfer' and x."recordId" = o."recordId"))), 0);
      if o.amount > v_free then raise exception 'This account has % in savings to move.', app_private.ugx(greatest(0, v_free)); end if;
      o.status := 'check';
    end if;
  end if;
  o.status := coalesce(o.status, case when o.method = 'Cash' then 'check' else 'new' end);
  insert into public."memberOrders" select o.*;
  perform app_private.say(o."memberId", o.id, 'member', case o.kind
    when 'withdrawal' then 'Withdrawal order: ' || app_private.ugx(o.amount)
    when 'transfer' then 'Move ' || app_private.ugx(o.amount) || ' from savings to ' || o.label
    else 'Deposit order: ' || app_private.ugx(o.amount) || ' for ' || o.label end);
  return jsonb_build_object('id', o.id);
end $$;

create or replace function public.member_order_step(p_code text, p_id uuid, p_step text, p_tid text default '') returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare
  a public."memberAccounts" := app_private.account_for(p_code); r jsonb := app_private.refusal(a); o public."memberOrders";
  v_tid text := upper(left(regexp_replace(coalesce(p_tid, ''), '[^A-Za-z0-9./-]', '', 'g'), 60));
begin
  if r is not null then return r; end if;
  select * into o from public."memberOrders" where id = p_id and "memberId" = a."memberId" for update;
  if o.id is null then raise exception 'This order was not found.'; end if;
  if p_step = 'paid' and o.kind = 'deposit' and o.status = 'pay' then
    if length(v_tid) < 4 then raise exception 'Enter the transaction ID from your payment message.'; end if;
    if exists (select 1 from public."memberOrders" x where x.kind = 'deposit' and upper(x.tid) = v_tid and x.id <> o.id and x.status not in ('rejected', 'cancelled')) then
      raise exception 'This transaction ID was already used. Check your payment message.';
    end if;
    update public."memberOrders" set tid = v_tid, status = 'check', "updatedAt" = now() where id = o.id;
    perform app_private.say(o."memberId", o.id, 'member', 'I have paid. Transaction ID: ' || v_tid);
  elsif p_step = 'received' and o.kind = 'withdrawal' and o.status = 'paid' then
    update public."memberOrders" set status = 'done', "updatedAt" = now() where id = o.id;
    perform app_private.say(o."memberId", o.id, 'member', 'I have received ' || app_private.ugx(o.amount));
  elsif p_step = 'cancel' and (o.status in ('new', 'pay') or (o.status = 'check' and (o.kind <> 'deposit' or o.method = 'Cash'))) then
    update public."memberOrders" set status = 'cancelled', "updatedAt" = now() where id = o.id;
    perform app_private.say(o."memberId", o.id, 'member', 'Order cancelled');
  else
    raise exception 'This order has already moved on. Refresh the chat.';
  end if;
  return '{}';
end $$;

-- ─── Admin side of an order ─────────────────────────────────────────────────
create or replace function app_private.staff_order(p_id uuid) returns public."memberOrders" language plpgsql set search_path = '' as $$
declare o public."memberOrders";
begin
  if public.is_admin() is not true then raise exception 'Only SACCO staff can do this.'; end if;
  select * into o from public."memberOrders" where id = p_id for update;
  if o.id is null then raise exception 'This order was not found.'; end if;
  return o;
end $$;
create or replace function app_private.log_order(o public."memberOrders", p_action text, p_reason text) returns void language sql set search_path = '' as $$
  insert into public."memberActions" (action, reason, "memberId", "memberName", "createdAt")
  values (p_action || ' · ' || app_private.ugx(o.amount) || ' · ' || o.label, p_reason, o."memberId", o."memberName", now())
$$;

-- What the member has now, for the admin to check before confirming
create or replace function public.order_account(p_id uuid) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare o public."memberOrders" := app_private.staff_order(p_id); ids text[] := app_private.person_ids(o."memberId"::text);
begin
  return jsonb_build_object(
    'records', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'label', coalesce(nullif(m."sheetSource", ''), 'Account'), 'withdrawable', w.amount,
        'savings', (select coalesce(sum(s."savingAmount"), 0) from public."saccoSavings" s where s."memberId"::text = m.id::text),
        'shares', (select coalesce(sum(s."shareCount"), 0) from public."saccoShares" s where s."memberId"::text = m.id::text)) order by m."sheetSource", m.id), '[]')
      from public."saccoMembers" m join app_private.withdrawable(ids) w on w.id = m.id::text),
    'investment', (select jsonb_build_object('name', i.name, 'paid', i."investmentAmount", 'target', i."programAmount")
      from public."saccoInvestors" i where i.id::text = o."investmentId"),
    -- Before sending a withdrawal: the phone numbers the SACCO already had for this person
    -- (not one typed at a sign-up that gave the number automatically), and that sign-up, if any
    'phones', (select coalesce(jsonb_agg(distinct p), '[]') from (
        select app_private.phone_key(m.phone) as p from public."saccoMembers" m where m.id::text = any (ids)
        union select app_private.phone_key(x.phone) from public."memberApplications" x
        where x.status = 'approved' and x."memberId"::text = any (ids) and coalesce(x."decisionReason", '') not like 'Existing member confirmed by%') s
      where length(p) = 9),
    'signUp', (select jsonb_build_object('reason', x.reason, 'at', x."createdAt") from public."memberActions" x
      where x."memberId"::text = any (ids) and x.action = 'Member number issued at sign-up' order by x."createdAt" desc limit 1));
end $$;

create or replace function public.order_pay_to(p_id uuid, p_details text) returns void
  language plpgsql security definer set search_path = '' as $$
declare o public."memberOrders" := app_private.staff_order(p_id); v text := left(trim(coalesce(p_details, '')), 300);
begin
  if o.kind <> 'deposit' or o.status not in ('new', 'pay') then raise exception 'This order has already moved on. Refresh the chat.'; end if;
  if length(v) < 3 then raise exception 'Write the number or account the member should pay to.'; end if;
  update public."memberOrders" set "payTo" = v, status = 'pay', "updatedAt" = now() where id = o.id;
  perform app_private.say(o."memberId", o.id, 'admin', 'Pay ' || app_private.ugx(o.amount) || ' to: ' || v || E'\nThen send the transaction ID here.');
  perform app_private.log_order(o, 'Payment details sent', v);
end $$;

create or replace function public.order_reject(p_id uuid, p_reason text) returns void
  language plpgsql security definer set search_path = '' as $$
declare o public."memberOrders" := app_private.staff_order(p_id); v text := left(trim(coalesce(p_reason, '')), 500);
begin
  if o.status not in ('new', 'pay', 'check') then raise exception 'This order is already finished.'; end if;
  if v = '' then raise exception 'A reason is required for every action.'; end if;
  update public."memberOrders" set status = 'rejected', reason = v, "updatedAt" = now() where id = o.id;
  perform app_private.say(o."memberId", o.id, 'admin', 'Order not approved: ' || v);
  perform app_private.log_order(o, initcap(o.kind) || ' declined', v);
end $$;

-- Adds money to (or takes it from) the month it moved in: in the member's sheet and in the yearly record.
-- After the sheet's own twelve months it goes to the balance brought forward and to a record for the new year.
create or replace function app_private.post_month(p_record text, p_amount numeric, p_day date) returns void
  language plpgsql set search_path = '' as $$
declare v_mon text := lower(to_char(p_day, 'mon')); v_sheet text; v_from date; v_year text; v_now text := to_char(p_day, 'YYYY'); v_in boolean;
begin
  select coalesce("sheetSource", '') into v_sheet from public."saccoMembers" where id::text = p_record;
  v_from := case v_sheet when 'Financial Year 1' then date '2026-01-01' when 'Financial Year 2' then date '2026-02-01' when 'Financial Year 3' then date '2026-07-01' end;
  v_year := case v_sheet when 'Financial Year 1' then '2026' when 'Financial Year 2' then '2026-2027' when 'Financial Year 3' then '2027' end;
  v_in := v_from is null or (p_day >= v_from and p_day < v_from + interval '12 months');
  execute format('update public."saccoMembers" set total = coalesce(total, 0) + $1, %1$I = coalesce(%1$I, 0) + $1 where id::text = $2',
    case when v_in then v_mon else 'correctBalance' end) using p_amount, p_record;
  if v_year is null or not v_in then
    v_year := case when v_year = v_now then v_now || '-' || (v_now::int + 1) else v_now end;
  end if;
  if not exists (select 1 from public."saccoYearlySavings" where "memberId"::text = p_record and year::text = v_year) then
    insert into public."saccoYearlySavings" (id, "memberId", year, total, "createdAt") values (gen_random_uuid()::text, p_record, v_year, 0, now());
  end if;
  execute format('update public."saccoYearlySavings" set total = coalesce(total, 0) + $1, %1$I = coalesce(%1$I, 0) + $1 where "memberId"::text = $2 and year::text = $3', v_mon)
    using p_amount, p_record, v_year;
end $$;
-- Savings go up or down; p_free is how much of the change belongs to the part the member may withdraw
create or replace function app_private.post_savings(p_record text, p_amount numeric, p_free numeric) returns void
  language plpgsql set search_path = '' as $$
begin
  update public."saccoMembers" set savings = coalesce(savings, 0) + p_amount, withdrawable = coalesce(withdrawable, 0) + p_free,
    mandatory = coalesce(mandatory, 0) + p_amount - p_free where id::text = p_record;
  update public."saccoSavings" set "savingAmount" = coalesce("savingAmount", 0) + p_amount, "updatedAt" = now()
    where id = (select id from public."saccoSavings" where "memberId"::text = p_record order by id limit 1);
  if not found then
    insert into public."saccoSavings" (id, "memberId", "savingAmount", "updatedAt") values (gen_random_uuid()::text, p_record, p_amount, now());
  end if;
end $$;
create or replace function app_private.post_shares(p_record text, p_amount numeric) returns void
  language plpgsql set search_path = '' as $$
begin
  update public."saccoMembers" set shares = coalesce(shares, 0) + p_amount, "noOfShares" = coalesce("noOfShares", 0) + p_amount / 100000 where id::text = p_record;
  update public."saccoShares" set "shareCount" = coalesce("shareCount", 0) + p_amount / 100000
    where id = (select id from public."saccoShares" where "memberId"::text = p_record order by id limit 1);
  if not found then
    insert into public."saccoShares" (id, "memberId", "shareCount", "createdAt") values (gen_random_uuid()::text, p_record, p_amount / 100000, now());
  end if;
end $$;

-- Confirms an order: the money, the balances and the ledger change together.
--   p_record: the account it belongs to (deposit or transfer)
--   p_free:   how much of a savings deposit the member may withdraw later
--   p_ref:    transaction ID of a payout, or the receipt number of a cash deposit
create or replace function public.order_confirm(p_id uuid, p_reason text, p_record text default null, p_free numeric default 0, p_ref text default '') returns void
  language plpgsql security definer set search_path = '' as $$
declare
  o public."memberOrders" := app_private.staff_order(p_id);
  v_reason text := left(trim(coalesce(p_reason, '')), 500);
  v_ref text := upper(left(regexp_replace(coalesce(p_ref, ''), '[^A-Za-z0-9./-]', '', 'g'), 60));
  ids text[] := app_private.person_ids(o."memberId"::text);
  v_rec text := coalesce(nullif(p_record, ''), o."recordId", o."memberId"::text);
  v_day date := (now() at time zone 'Africa/Kampala')::date;
  v_method text := case o.method when 'MTN Mobile Money' then 'MTN MM' when 'Airtel Money' then 'Airtel MM' when 'Savings' then 'Internal Transfer' else o.method end;
  v_mark text; v_cat text; v_type text := 'Income'; v_what text; v_left numeric; v_take numeric; inv public."saccoInvestors"; w record;
begin
  if o.status <> 'check' then raise exception 'This order cannot be confirmed now. Refresh the chat.'; end if;
  if v_reason = '' then raise exception 'A reason is required for every action.'; end if;
  if not v_rec = any (ids) then raise exception 'That account does not belong to this member.'; end if;
  if o.kind = 'withdrawal' and o.method <> 'Cash' and length(v_ref) < 4 then raise exception 'Enter the transaction ID of the money you sent.'; end if;
  perform 1 from public."saccoMembers" where id::text = any (ids) order by id for update;
  v_mark := case when o.method = 'Cash' and v_ref ~ '^\d+$' then 'Receipt ' || v_ref || ' · '
                 when coalesce(nullif(o.tid, ''), v_ref) <> '' then 'Transaction ' || coalesce(nullif(o.tid, ''), v_ref) || ' · ' else '' end;

  if o.kind = 'withdrawal' then
    v_left := o.amount;
    for w in select x.id, x.amount from app_private.withdrawable(ids) x where x.amount > 0 order by x.amount desc, x.id loop
      v_take := least(v_left, w.amount);
      exit when v_take <= 0;
      perform app_private.post_savings(w.id, -v_take, -v_take);
      perform app_private.post_month(w.id, -v_take, v_day);
      insert into public."saccoTransactions" (id, date, type, source, category, amount, "paymentMethod", "isBanked", description, "createdAt")
      values (gen_random_uuid()::text, v_day::text, 'Expense', v_method, 'Withdrawal', v_take, v_method, v_method = 'Bank',
        '[mid:' || w.id || '] ' || v_mark || 'Withdrawal ordered in the chat', now());
      v_left := v_left - v_take;
    end loop;
    if v_left > 0 then raise exception 'This member can only withdraw %.', app_private.ugx(o.amount - v_left); end if;
  else
    if o.purpose = 'savings' then
      if coalesce(p_free, 0) < 0 or coalesce(p_free, 0) > o.amount then raise exception 'The withdrawable part cannot be more than the deposit.'; end if;
      perform app_private.post_savings(v_rec, o.amount, coalesce(p_free, 0));
      v_cat := 'Savings'; v_what := 'Savings deposit';
    elsif o.purpose = 'fee' then
      update public."saccoMembers" set admin = coalesce(admin, 0) + o.amount where id::text = v_rec;
      v_cat := 'Admin Fee'; v_what := 'Membership fee';
    elsif o.purpose = 'phase' then
      select * into inv from public."saccoInvestors" where id::text = o."investmentId" for update;
      if inv.id is null then raise exception 'This phase record no longer exists.'; end if;
      v_left := greatest(0, coalesce(inv."programAmount", 0) - coalesce(inv."investmentAmount", 0));
      if o.amount > v_left then raise exception 'Only % is left to pay on this phase.', app_private.ugx(v_left); end if;
      update public."saccoInvestors" set "investmentAmount" = coalesce("investmentAmount", 0) + o.amount, balance = v_left - o.amount,
        status = case when o.amount = v_left then 'CLEARED' else 'PENDING' end where id::text = o."investmentId";
      v_cat := case when inv."investmentPhase" = 'Phase 4' then 'Phase 4 Goat Project' else 'Investment Club' end;
      v_what := o.label || ' payment';
    else
      v_cat := 'Share Purchase'; v_what := (o.amount / 100000) || case when o.amount = 100000 then ' share' else ' shares' end;
      if o.kind = 'transfer' then
        select coalesce(sum(s."savingAmount"), 0) into v_left from public."saccoSavings" s where s."memberId"::text = v_rec;
        if v_left < o.amount then raise exception 'This account only has % in savings.', app_private.ugx(v_left); end if;
        select least(x.amount, o.amount) into v_take from app_private.withdrawable(array[v_rec]) x; -- the withdrawable part is used first
        perform app_private.post_savings(v_rec, -o.amount, -v_take);
        v_type := 'Transfer'; v_what := v_what || ' bought with savings,';
      end if;
      perform app_private.post_shares(v_rec, o.amount);
    end if;
    if o.kind = 'deposit' and o.purpose <> 'phase' then perform app_private.post_month(v_rec, o.amount, v_day); end if;
    insert into public."saccoTransactions" (id, date, type, source, category, amount, "paymentMethod", "isBanked", description, "createdAt")
    values (gen_random_uuid()::text, v_day::text, v_type, v_method, v_cat, o.amount, v_method, v_method = 'Bank',
      '[mid:' || v_rec || '] ' || v_mark || v_what || ' ordered in the chat', now());
  end if;

  update public."memberOrders" set status = case when kind = 'withdrawal' then 'paid' else 'done' end, reason = v_reason,
    "recordId" = case when kind = 'withdrawal' then null else v_rec end, tid = case when tid = '' then v_ref else tid end,
    "confirmedAt" = now(), "updatedAt" = now() where id = o.id;
  perform app_private.say(o."memberId", o.id, 'admin', case o.kind
    when 'withdrawal' then app_private.ugx(o.amount) || ' sent' || case when o.destination <> '' then ' to ' || o.destination else '' end || case when v_ref <> '' then '. Transaction ID: ' || v_ref else '' end
    when 'transfer' then app_private.ugx(o.amount) || ' moved from savings to shares.'
    else app_private.ugx(o.amount) || ' received for ' || o.label || '. Thank you.' end);
  perform app_private.log_order(o, initcap(o.kind) || ' confirmed', v_reason);
end $$;

do $$
declare f text;
begin
  foreach f in array array['order_account(uuid)', 'order_pay_to(uuid,text)', 'order_reject(uuid,text)', 'order_confirm(uuid,text,text,numeric,text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ─── What the website may call ──────────────────────────────────────────────
create or replace function public.member_login(p_code text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare a public."memberAccounts" := app_private.account_for(p_code); r jsonb := app_private.refusal(a);
begin
  if r is not null then return r; end if;
  -- A member code (account_for has already refused one that has an email login):
  -- the member adds an email and password before the account opens
  if trim(coalesce(p_code, '')) not like 'S-%' then
    return jsonb_build_object('needsLogin', true, 'account', jsonb_build_object('memberName', a."memberName"));
  end if;
  update public."memberAccounts" set "lastLoginAt" = now() where id = a.id;
  return app_private.account_json(a);
end $$;

-- Called while signed in with the new email and password, right after logging in with the member code
create or replace function public.member_add_login(p_code text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); a public."memberAccounts"; r jsonb;
begin
  if v_uid is null then raise exception 'Sign in with your new email and password first.'; end if;
  if trim(coalesce(p_code, '')) like 'S-%' then raise exception 'Log in with your member code.'; end if;
  a := app_private.account_for(p_code);
  r := app_private.refusal(a);
  if r is not null then return r; end if;
  if exists (select 1 from public."memberAccounts" where "authUserId" = v_uid and id <> a.id)
     or exists (select 1 from public."memberApplications" where "authUserId" = v_uid and status <> 'declined'
                and "memberId" is distinct from a."memberId") then
    raise exception 'This email is already used by another account. Use a different email.';
  end if;
  update public."memberAccounts" set "authUserId" = v_uid, "lastLoginAt" = now(), "updatedAt" = now() where id = a.id returning * into a;
  insert into public."memberActions" (action, reason, "memberId", "memberName", "createdAt")
  values ('Email sign-in added to member', 'Added by the member after logging in with their member code', a."memberId", a."memberName", now());
  return app_private.signed_in(a);
end $$;

create or replace function public.member_logout(p_token text) returns void
  language sql security definer set search_path = '' as $$
  delete from app_private.member_sessions where token_hash = extensions.digest(trim(coalesce(p_token, '')), 'sha256')
$$;

-- "Continue with Google": the email comes from Google's own sign-in, never from the page
create or replace function public.member_login_google() returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare v_email text := lower(trim(auth.jwt() ->> 'email')); app public."memberApplications"; a public."memberAccounts"; r jsonb;
begin
  if coalesce(auth.jwt() -> 'app_metadata' ->> 'provider', '') <> 'google' or coalesce(v_email, '') = '' then
    return jsonb_build_object('error', 'not_found');
  end if;
  select * into app from public."memberApplications"
    where status = 'approved' and lower(trim(email)) = v_email order by "decidedAt" desc nulls last limit 1;
  if app.id is null then return jsonb_build_object('error', 'not_found'); end if;
  select * into a from public."memberAccounts"
    where "applicationId" = app.id or "memberId" = app."memberId" order by ("applicationId" = app.id) desc nulls last limit 1;
  r := app_private.refusal(a);
  if r is not null then return r; end if;
  update public."memberAccounts" set "lastLoginAt" = now() where id = a.id;
  return app_private.account_json(a);
end $$;

create or replace function public.member_portal(p_code text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare a public."memberAccounts" := app_private.account_for(p_code); r jsonb := app_private.refusal(a); ids text[];
begin
  if r is not null then return r; end if;
  ids := app_private.person_ids(a."memberId"::text);
  return jsonb_build_object(
    'memberId', a."memberId",
    'records', (select coalesce(jsonb_agg(to_jsonb(m) - 'personId' order by m."sheetSource", m.id), '[]') from public."saccoMembers" m where m.id::text = any (ids)),
    'shares', (select coalesce(jsonb_agg(to_jsonb(s)), '[]') from public."saccoShares" s where s."memberId"::text = any (ids)),
    'savings', (select coalesce(jsonb_agg(to_jsonb(s)), '[]') from public."saccoSavings" s where s."memberId"::text = any (ids)),
    'yearlySavings', (select coalesce(jsonb_agg(to_jsonb(y)), '[]') from public."saccoYearlySavings" y where y."memberId"::text = any (ids)),
    -- Phases of this person in any year, including one held with a partner ("A & B").
    -- Pioneer money is the holders' shares, so what is paid follows the live share count.
    'investments', (
      select coalesce(jsonb_agg(to_jsonb(i) || case when i."investmentPhase" = 'Pioneer' then coalesce((
          select jsonb_build_object('investmentAmount', least(i."programAmount", sum(s."shareCount") * 100000))
          from public."saccoMembers" h join public."saccoShares" s on s."memberId"::text = h.id::text
          where h.name = any (string_to_array(i.name, ' & ')) having count(*) > 0), '{}') else '{}' end), '[]')
      from app_private.person_investments(ids) i),
    'canWithdraw', app_private.can_withdraw(a."memberId", ids),
    'orders', app_private.orders_json(a."memberId"),
    'transactions', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.date desc), '[]') from public."saccoTransactions" t
      where substring(t.description from '^\[mid:([^\]]+)\]') = any (ids)));
end $$;

-- Members sign up with an email and password. Their records are tied to that login (its id),
-- never to the email text alone, because Supabase does not check that the email is really theirs.
alter table public."memberApplications" add column if not exists "authUserId" uuid;
create index if not exists member_applications_auth_user on public."memberApplications" ("authUserId");

-- Member logins never get a staff profile row (so nobody can switch one on by mistake)
create or replace function public.add_profile_for_new_login() returns trigger
  language plpgsql security definer set search_path = public
  as $$
begin
  if coalesce(new.raw_user_meta_data ->> 'kind', '') = 'member' then return new; end if;
  insert into public.profiles (id, email, full_name)
  values (new.id, lower(coalesce(new.email, '')), coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
delete from public.profiles p using auth.users u
  where u.id = p.id and coalesce(u.raw_user_meta_data ->> 'kind', '') = 'member' and not p.active;

-- Signing in with email and password: the login must be the one that made the application
create or replace function public.member_login_auth() returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); app public."memberApplications"; a public."memberAccounts"; r jsonb;
begin
  if v_uid is null then return jsonb_build_object('error', 'not_found'); end if;
  select * into a from public."memberAccounts" where "authUserId" = v_uid;
  if a.id is not null then
    r := app_private.refusal(a);
    if r is not null then return r; end if;
    update public."memberAccounts" set "lastLoginAt" = now() where id = a.id;
    return app_private.signed_in(a);
  end if;
  select * into app from public."memberApplications" where "authUserId" = v_uid order by "createdAt" desc limit 1;
  if app.id is null then return jsonb_build_object('error', 'not_found'); end if;
  if app.status = 'pending' then return jsonb_build_object('error', 'pending'); end if;
  if app.status <> 'approved' then return jsonb_build_object('error', 'declined', 'reason', coalesce(app."decisionReason", '')); end if;
  select * into a from public."memberAccounts"
    where "applicationId" = app.id or "memberId" = app."memberId" order by ("applicationId" = app.id) desc nulls last limit 1;
  r := app_private.refusal(a);
  if r is not null then return r; end if;
  update public."memberAccounts" set "lastLoginAt" = now() where id = a.id;
  return app_private.signed_in(a);
end $$;

create or replace function public.member_sign_up(p_form jsonb, p_receipt text default '', p_amount text default '') returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare
  v_ip text := app_private.client_ip();
  v_name text := trim(left(p_form ->> 'fullName', 200));
  v_phone text := regexp_replace(left(coalesce(p_form ->> 'phone', ''), 40), '[\s().-]', '', 'g');
  v_receipt text := ltrim(regexp_replace(left(coalesce(p_receipt, ''), 20), '\D', '', 'g'), '0');
  v_amount numeric := nullif(regexp_replace(left(coalesce(p_amount, ''), 20), '\D', '', 'g'), '')::numeric;
  v_app uuid := gen_random_uuid();
  v_uid uuid := auth.uid();
  v_people text[]; v_proof text; v_ids text[]; v_reason text; v_bytes bytea; v_code text;
  m public."saccoMembers"; a public."memberAccounts";
begin
  if v_uid is null then raise exception 'Sign up with your email and a password.'; end if;
  if exists (select 1 from public."memberApplications" where "authUserId" = v_uid and status <> 'declined') then
    raise exception 'This email already has an account. Sign in with your email and password.';
  end if;
  if coalesce(v_name, '') = '' or length(app_private.phone_key(v_phone)) < 9 then
    raise exception 'Enter your full name and a valid phone number.';
  end if;
  if length(p_form ->> 'photo') > 4000000 or length(p_form ->> 'nokPhoto') > 4000000 then
    raise exception 'The photo is too large.';
  end if;
  if (select count(*) from app_private.attempts where ip = v_ip and kind = 'signup' and at > now() - interval '1 hour') >= 60 then
    raise exception 'Too many applications from this connection. Please try again later.';
  end if;
  insert into app_private.attempts (ip, kind) values (v_ip, 'signup');

  insert into public."memberApplications"
    (id, "fullName", phone, email, nin, "dateOfBirth", gender, address, occupation, photo,
     "nokName", "nokPhone", "nokRelationship", "nokNin", "nokPhoto", status, "createdAt", "authUserId")
  values (v_app, v_name, v_phone, left(coalesce(p_form ->> 'email', ''), 200), left(coalesce(p_form ->> 'nin', ''), 60),
     left(coalesce(p_form ->> 'dateOfBirth', ''), 30), left(coalesce(p_form ->> 'gender', ''), 30),
     left(coalesce(p_form ->> 'address', ''), 300), left(coalesce(p_form ->> 'occupation', ''), 200), coalesce(p_form ->> 'photo', ''),
     left(coalesce(p_form ->> 'nokName', ''), 200), regexp_replace(left(coalesce(p_form ->> 'nokPhone', ''), 40), '[\s().-]', '', 'g'),
     left(coalesce(p_form ->> 'nokRelationship', ''), 100), left(coalesce(p_form ->> 'nokNin', ''), 60), coalesce(p_form ->> 'nokPhoto', ''),
     'pending', now(), v_uid);

  -- New members never get a number here: they wait for the SACCO to approve the application.
  -- Only someone who says they are already a member can be matched to their records.
  if coalesce(p_form ->> 'existing', '') <> 'true' then return jsonb_build_object('account', null); end if;

  -- A member who already has a member code: the code proves it (once; a code already tied to another login waits for the SACCO)
  if coalesce(p_form ->> 'accessCode', '') <> '' then
    a := app_private.account_for(p_form ->> 'accessCode');
    if a.id is not null and a.status = 'active' and app_private.names_agree(v_name, a."memberName")
       and not exists (select 1 from public."memberApplications" x where x.status = 'approved' and x."authUserId" is not null
                       and x."authUserId" <> v_uid and (x.id = a."applicationId" or x."memberId" = a."memberId")) then
      v_reason := 'Existing member confirmed by their member code';
      update public."memberApplications" set status = 'approved', "decisionReason" = v_reason, "decidedAt" = now(), "memberId" = a."memberId" where id = v_app;
      insert into public."memberActions" (action, reason, "memberId", "applicationId", "memberName", "createdAt")
      values ('Email sign-in added to member', v_reason, a."memberId", v_app, a."memberName", now());
      update public."memberAccounts" set "lastLoginAt" = now() where id = a.id;
      return app_private.signed_in(a);
    end if;
    return jsonb_build_object('account', null, 'codeWrong', true);
  end if;

  -- An existing member is proved by the phone number on file...
  select array_agg(distinct x."personId") into v_people from public."saccoMembers" x
  where app_private.phone_key(x.phone) = app_private.phone_key(v_phone)
    and exists (select 1 from public."saccoMembers" o where o."personId" = x."personId" and app_private.names_agree(v_name, o.name));
  if cardinality(v_people) = 1 then
    v_proof := 'the phone number on file';
  -- ...or by the number and amount of one of their receipts (few tries an hour, so it cannot be guessed)
  elsif v_receipt <> '' and v_amount > 0 and (select count(*) from app_private.attempts
        where ip = v_ip and kind = 'proof' and at > now() - interval '1 hour') < 20 then
    select array_agg(distinct x."personId") into v_people from public."saccoMembers" x
    where x.id::text in (
        select substring(t.description from '^\[mid:([^\]]+)\]') from public."saccoTransactions" t
        where t.description like '%Receipt ' || v_receipt || ' ·%'
        group by 1 having bool_or(t.amount = v_amount) or sum(t.amount) = v_amount)
      and exists (select 1 from public."saccoMembers" o where o."personId" = x."personId" and app_private.names_agree(v_name, o.name));
    if cardinality(v_people) = 1 then v_proof := 'receipt ' || v_receipt;
    else insert into app_private.attempts (ip, kind) values (v_ip, 'proof'); end if;
  end if;
  if v_proof is null then return jsonb_build_object('account', null); end if;

  perform pg_advisory_xact_lock(hashtext(v_people[1]));
  select * into m from public."saccoMembers" where "personId" = v_people[1] order by "sheetSource", id limit 1;
  v_ids := app_private.person_ids(m.id::text);
  if exists (select 1 from public."memberAccounts" where "memberId"::text = any (v_ids)) then
    return jsonb_build_object('account', null); -- already has a number: the admin decides
  end if;

  loop -- 6 random characters, without 0/O and 1/I
    v_bytes := uuid_send(gen_random_uuid());
    select 'JBS-' || string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', get_byte(v_bytes, i) % 32 + 1, 1), '') into v_code from generate_series(0, 5) i;
    exit when not exists (select 1 from public."memberAccounts" where "accessCode" = v_code);
  end loop;
  insert into public."memberAccounts" ("memberId", "memberName", "accessCode", "applicationId", status, "createdAt", "updatedAt")
  values (m.id::text::uuid, m.name, v_code, v_app, 'active', now(), now()) returning * into a;
  v_reason := 'Existing member confirmed by ' || v_proof;
  update public."memberApplications" set status = 'approved', "decisionReason" = v_reason, "decidedAt" = now(), "memberId" = m.id::text::uuid where id = v_app;
  insert into public."memberActions" (action, reason, "memberId", "applicationId", "memberName", "createdAt")
  values ('Member number issued at sign-up', v_reason, m.id::text::uuid, v_app, m.name, now());
  return app_private.signed_in(a);
end $$;

create or replace function public.application_status(p_phone text) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('status', status, 'decisionReason', case when status = 'declined' then "decisionReason" else '' end)
  from public."memberApplications"
  where length(app_private.phone_key(p_phone)) = 9 and app_private.phone_key(phone) = app_private.phone_key(p_phone)
  order by "createdAt" desc limit 1
$$;

create or replace function public.member_goals(p_code text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare a public."memberAccounts" := app_private.account_for(p_code); r jsonb := app_private.refusal(a);
begin
  if r is not null then return r; end if;
  return jsonb_build_object('rows', (select coalesce(jsonb_agg(to_jsonb(g) order by g."createdAt"), '[]') from public."savingsGoals" g where g."memberId" = a."memberId"));
end $$;

create or replace function public.member_goal_add(p_code text, p_title text, p_amount bigint, p_date date default null) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare a public."memberAccounts" := app_private.account_for(p_code); r jsonb := app_private.refusal(a);
begin
  if r is not null then return r; end if;
  if trim(coalesce(p_title, '')) = '' or coalesce(p_amount, 0) <= 0 then raise exception 'Give the plan a name and a target amount.'; end if;
  if (select count(*) from public."savingsGoals" where "memberId" = a."memberId") >= 30 then raise exception 'You already have 30 plans. Remove one first.'; end if;
  insert into public."savingsGoals" ("memberId", title, "targetAmount", "targetDate", "createdAt")
  values (a."memberId", left(trim(p_title), 120), p_amount, p_date, now());
  return '{}';
end $$;

create or replace function public.member_goal_delete(p_code text, p_id uuid) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare a public."memberAccounts" := app_private.account_for(p_code); r jsonb := app_private.refusal(a);
begin
  if r is not null then return r; end if;
  delete from public."savingsGoals" where id = p_id and "memberId" = a."memberId";
  return '{}';
end $$;

create or replace function public.member_chat(p_code text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare a public."memberAccounts" := app_private.account_for(p_code); r jsonb := app_private.refusal(a);
begin
  if r is not null then return r; end if;
  return jsonb_build_object('rows', (select coalesce(jsonb_agg(to_jsonb(c) order by c."createdAt"), '[]')
    from (select * from public."chatMessages" where "memberId" = a."memberId" order by "createdAt" desc limit 500) c),
    'orders', app_private.orders_json(a."memberId"));
end $$;

create or replace function public.member_chat_unread(p_code text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare a public."memberAccounts" := app_private.account_for(p_code); r jsonb := app_private.refusal(a);
begin
  if r is not null then return r; end if;
  return jsonb_build_object('count', (select count(*) from public."chatMessages" where "memberId" = a."memberId" and sender = 'admin' and not "readByMember"));
end $$;

create or replace function public.member_chat_send(p_code text, p_body text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare a public."memberAccounts" := app_private.account_for(p_code); r jsonb := app_private.refusal(a);
begin
  if r is not null then return r; end if;
  if trim(coalesce(p_body, '')) = '' then return '{}'; end if;
  insert into public."chatMessages" ("memberId", sender, body, "readByAdmin", "readByMember", "createdAt")
  values (a."memberId", 'member', left(trim(p_body), 4000), false, true, now());
  return '{}';
end $$;

create or replace function public.member_chat_read(p_code text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare a public."memberAccounts" := app_private.account_for(p_code); r jsonb := app_private.refusal(a);
begin
  if r is not null then return r; end if;
  update public."chatMessages" set "readByMember" = true where "memberId" = a."memberId" and not "readByMember";
  return '{}';
end $$;

do $$
declare f text;
begin
  foreach f in array array['member_login(text)', 'member_portal(text)', 'member_sign_up(jsonb,text,text)', 'application_status(text)',
    'member_goals(text)', 'member_goal_add(text,text,bigint,date)', 'member_goal_delete(text,uuid)',
    'member_chat(text)', 'member_chat_unread(text)', 'member_chat_send(text,text)', 'member_chat_read(text)',
    'member_order_place(text,jsonb)', 'member_order_step(text,uuid,text,text)', 'member_logout(text)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;
revoke all on function public.member_add_login(text) from public, anon;
grant execute on function public.member_add_login(text) to authenticated;
revoke all on function public.member_login_auth() from public, anon;
grant execute on function public.member_login_auth() to authenticated;
revoke all on function public.member_login_google() from public, anon;
grant execute on function public.member_login_google() to authenticated;

-- ─── The lock ───────────────────────────────────────────────────────────────
do $$
declare t text; p record;
begin
  foreach t in array array[
    'saccoMembers', 'saccoShares', 'saccoSavings', 'saccoYearlySavings', 'saccoInvestors', 'saccoTransactions',
    'memberApplications', 'memberAccounts', 'memberActions', 'savingsGoals', 'chatMessages', 'memberOrders',
    'finances', 'animals', 'healthRecords', 'breedingRecords', 'milkRecords', 'feedInventory', 'feedTransactions',
    'staff', 'attendance', 'tasks', 'notifications', 'farmSettings'] loop
    if to_regclass(format('public.%I', t)) is null then continue; end if;
    execute format('alter table public.%I enable row level security', t);
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
    execute format('create policy staff_only on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
    execute format('revoke all on public.%I from public, anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

commit;
notify pgrst, 'reload schema';

-- Result: every table. Only website content should say PUBLIC.
select c.relname as "table",
       case when has_table_privilege('anon', c.oid, 'select') then 'PUBLIC (website content)' else 'LOCKED' end as "who can read it"
from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')
order by 2 desc, 1;
