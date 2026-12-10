create table public.campus_chat_messages (
  id uuid primary key default gen_random_uuid(),
  sender_token_hash text not null,
  client_message_id uuid not null,
  account_id text not null,
  campus_scope text not null,
  content text not null check (char_length(btrim(content)) between 1 and 500),
  created_at timestamptz not null default now(),
  unique (sender_token_hash, client_message_id)
);

create index campus_chat_scope_created_idx on public.campus_chat_messages (campus_scope, created_at desc, id);
create index campus_chat_sender_created_idx on public.campus_chat_messages (sender_token_hash, created_at desc);
create index campus_chat_created_idx on public.campus_chat_messages (created_at);
alter table public.campus_chat_messages enable row level security;
revoke all on table public.campus_chat_messages from public, anon, authenticated, service_role;
grant select, insert, delete on table public.campus_chat_messages to service_role;

create function public.sync_campus_multiplayer(session_token_hash text, requested_scope text, next_pose jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  nearby jsonb;
begin
  nearby := public.sync_campus_presence(session_token_hash, requested_scope, next_pose);
  if nearby is null then return null; end if;

  return jsonb_build_object(
    'peers', nearby,
    'online', (
      select count(*) from public.campus_presence as presence
      join public.campus_sessions as session using (token_hash)
      where presence.campus_scope = requested_scope
        and presence.seen_at >= now() - interval '15 seconds'
        and session.kind = 'student' and session.expires_at > now()
    ),
    'messages', coalesce((
      select jsonb_agg(to_jsonb(recent) order by recent.created_at, recent.id) from (
        select id, account_id, content, created_at, sender_token_hash = session_token_hash as is_mine
        from public.campus_chat_messages
        where campus_scope = requested_scope and created_at >= now() - interval '30 minutes'
        order by created_at desc, id desc limit 40
      ) as recent
    ), '[]'::jsonb)
  );
end;
$$;

create function public.send_campus_message(session_token_hash text, requested_scope text, message_id uuid, message_text text)
returns integer language plpgsql set search_path = '' as $$
declare
  sender_id text;
begin
  select account_id into sender_id from public.campus_sessions
  where token_hash = session_token_hash and kind = 'student' and expires_at > now();
  if not found then return 401; end if;

  perform pg_advisory_xact_lock(hashtextextended(session_token_hash, 0));
  if exists (select 1 from public.campus_chat_messages
    where sender_token_hash = session_token_hash and client_message_id = message_id) then
    return 200;
  end if;
  if exists (select 1 from public.campus_chat_messages
    where sender_token_hash = session_token_hash and created_at > now() - interval '1 second') then
    return 429;
  end if;

  delete from public.campus_chat_messages where created_at < now() - interval '30 minutes';
  insert into public.campus_chat_messages (sender_token_hash, client_message_id, account_id, campus_scope, content)
  values (session_token_hash, message_id, sender_id, requested_scope, message_text);
  return 201;
end;
$$;

revoke execute on function public.sync_campus_multiplayer(text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.send_campus_message(text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.sync_campus_multiplayer(text, text, jsonb) to service_role;
grant execute on function public.send_campus_message(text, text, uuid, text) to service_role;
