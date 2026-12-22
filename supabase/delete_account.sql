-- A member deletes their own account (in the app, or on the website at /delete-account).
-- Removed at once: their email and password login, the sign-in keys on their devices, their member
-- number login, their authenticator app link and their savings plans. An application that was never
-- approved is deleted with its photos.
-- Kept, as the law and SACCO rules require: savings, shares, transactions and the membership file.
-- The deletion is written to the member action log so staff see it.
-- Run after lock_tables.sql and authenticator.sql. Safe to run again.

begin;

create or replace function app_private.delete_member_login(a public."memberAccounts", p_uid uuid) returns jsonb
  language plpgsql set search_path = '' as $$
declare v_name text := a."memberName";
begin
  if a.id is not null then
    delete from public."savingsGoals" where "memberId" = a."memberId";
    delete from app_private.member_sessions where account_id = a.id;
    delete from public."memberAccounts" where id = a.id;
  end if;
  if p_uid is not null then
    if a.id is null then
      select "fullName" into v_name from public."memberApplications" where "authUserId" = p_uid order by "createdAt" desc limit 1;
      -- Never approved: nothing the SACCO must keep
      delete from public."memberApplications" where "authUserId" = p_uid and status <> 'approved';
    end if;
    update public."memberApplications" set "authUserId" = null where "authUserId" = p_uid;
    if not exists (select 1 from public.profiles where id = p_uid) then -- never a staff login
      delete from auth.users where id = p_uid; -- also removes the authenticator app link
    end if;
  end if;
  insert into public."memberActions" (action, reason, "memberId", "memberName", "createdAt")
  values ('Account deleted by the member',
          case when a.id is not null
            then 'The member deleted their app account. Their login was removed; savings, shares and transaction records are kept as the law and SACCO rules require.'
            else 'The applicant deleted their login. Their application, which was not approved, was deleted.' end,
          a."memberId", coalesce(v_name, ''), now());
  return jsonb_build_object('deleted', true);
end $$;

-- In the app: the member logged in on this device
create or replace function public.member_delete_account(p_code text) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare a public."memberAccounts" := app_private.account_for(p_code);
begin
  if a.id is null then return jsonb_build_object('error', 'not_found'); end if; -- a deactivated account may still be deleted
  return app_private.delete_member_login(a, app_private.login_of(a));
end $$;

-- On the website: signed in with the email and password just now
create or replace function public.member_delete_login() returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); a public."memberAccounts";
begin
  if v_uid is null or exists (select 1 from public.profiles where id = v_uid) then return jsonb_build_object('error', 'not_found'); end if;
  select * into a from public."memberAccounts" where "authUserId" = v_uid;
  if a.id is null then
    select m.* into a from public."memberApplications" x join public."memberAccounts" m
      on m.id = (select id from public."memberAccounts" where "applicationId" = x.id or "memberId" = x."memberId"
                 order by ("applicationId" = x.id) desc nulls last limit 1)
      where x."authUserId" = v_uid and x.status = 'approved' order by x."decidedAt" desc nulls last limit 1;
  end if;
  return app_private.delete_member_login(a, v_uid);
end $$;

revoke all on function public.member_delete_account(text) from public;
grant execute on function public.member_delete_account(text) to anon, authenticated;
revoke all on function public.member_delete_login() from public, anon;
grant execute on function public.member_delete_login() to authenticated;

commit;
notify pgrst, 'reload schema';
