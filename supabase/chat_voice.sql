-- Voice notes in the chat (members and staff), WhatsApp style.
-- The recording is kept in its own table, so the chat list stays small: a message only says
-- that it has a voice note and how long it is, and the sound is fetched when someone presses play.
-- Members reach it only through the functions below (which check their sign-in key); staff read it directly.
-- Run after lock_tables.sql. Safe to run again.

begin;

alter table public."chatMessages" add column if not exists "voiceId" uuid;
alter table public."chatMessages" add column if not exists "voiceSeconds" int;

create table if not exists public."chatVoice" (
  id          uuid primary key default gen_random_uuid(),
  "memberId"  uuid not null,
  mime        text not null default 'audio/webm',
  data        text not null,               -- the recording, base64
  "createdAt" timestamptz not null default now()
);
create index if not exists chat_voice_member on public."chatVoice" ("memberId");

-- Same lock as every other SACCO table: staff only
alter table public."chatVoice" enable row level security;
drop policy if exists staff_only on public."chatVoice";
create policy staff_only on public."chatVoice" for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
revoke all on public."chatVoice" from public, anon;
grant select, insert, update, delete on public."chatVoice" to authenticated;

-- A member sends a voice note (at most 3 minutes, 40 an hour)
create or replace function public.member_chat_send_voice(p_code text, p_audio text, p_mime text, p_seconds int) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare a public."memberAccounts" := app_private.account_for(p_code); r jsonb := app_private.refusal(a); v_id uuid;
begin
  if r is not null then return r; end if;
  if coalesce(length(p_audio), 0) < 100 then raise exception 'The voice note is empty. Hold the microphone a little longer.'; end if;
  if length(p_audio) > 3000000 or coalesce(p_seconds, 0) > 185 then raise exception 'Voice notes can be up to 3 minutes long.'; end if;
  if coalesce(p_mime, '') !~ '^audio/[a-z0-9.+-]+(;.*)?$' then raise exception 'This recording type is not supported.'; end if;
  if (select count(*) from public."chatVoice" where "memberId" = a."memberId" and "createdAt" > now() - interval '1 hour') >= 40 then
    raise exception 'Too many voice notes. Please wait a little or type your message.';
  end if;
  insert into public."chatVoice" ("memberId", mime, data) values (a."memberId", left(p_mime, 60), p_audio) returning id into v_id;
  insert into public."chatMessages" ("memberId", sender, body, "voiceId", "voiceSeconds", "readByAdmin", "readByMember", "createdAt")
  values (a."memberId", 'member', 'Voice note', v_id, greatest(1, least(coalesce(p_seconds, 1), 185)), false, true, now());
  return '{}';
end $$;

-- A member plays a voice note of their own conversation
create or replace function public.member_chat_voice(p_code text, p_id uuid) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare a public."memberAccounts" := app_private.account_for(p_code); r jsonb := app_private.refusal(a); v public."chatVoice";
begin
  if r is not null then return r; end if;
  select * into v from public."chatVoice" where id = p_id and "memberId" = a."memberId";
  if v.id is null then return jsonb_build_object('error', 'not_found'); end if;
  return jsonb_build_object('mime', v.mime, 'data', v.data);
end $$;

revoke all on function public.member_chat_send_voice(text, text, text, int) from public;
grant execute on function public.member_chat_send_voice(text, text, text, int) to anon, authenticated;
revoke all on function public.member_chat_voice(text, uuid) from public;
grant execute on function public.member_chat_voice(text, uuid) to anon, authenticated;

commit;
notify pgrst, 'reload schema';
