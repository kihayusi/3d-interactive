create table public.campus_presence (
  token_hash text not null references public.campus_sessions (token_hash) on delete cascade,
  campus_scope text not null,
  player_id uuid not null default gen_random_uuid(),
  pose jsonb not null,
  seen_at timestamptz not null default now(),
  primary key (token_hash, campus_scope)
);

create index campus_presence_seen_at_idx on public.campus_presence (seen_at);
alter table public.campus_presence enable row level security;
revoke all on table public.campus_presence from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.campus_presence to service_role;

create function public.sync_campus_presence(session_token_hash text, requested_scope text, next_pose jsonb)
returns jsonb language plpgsql set search_path = '' as $$
begin
  perform 1 from public.campus_sessions
  where token_hash = session_token_hash and kind = 'student' and expires_at > now();
  if not found then
    return null;
  end if;

  delete from public.campus_presence where seen_at < now() - interval '15 seconds';
  insert into public.campus_presence as presence (token_hash, campus_scope, pose)
  values (session_token_hash, requested_scope, next_pose)
  on conflict (token_hash, campus_scope) do update set pose = excluded.pose, seen_at = now()
  where presence.seen_at <= now() - interval '500 milliseconds';

  return coalesce((
    select jsonb_agg(to_jsonb(peers)) from (
      select presence.player_id, session.account_id, presence.pose
      from public.campus_presence as presence
      join public.campus_sessions as session using (token_hash)
      where presence.campus_scope = requested_scope
        and presence.token_hash <> session_token_hash
        and presence.seen_at >= now() - interval '15 seconds'
        and session.kind = 'student' and session.expires_at > now()
        and presence.pose->'inside' = next_pose->'inside'
        and presence.pose->'floor' = next_pose->'floor'
      order by (cast(presence.pose->>'x' as double precision) - cast(next_pose->>'x' as double precision))^2
             + (cast(presence.pose->>'z' as double precision) - cast(next_pose->>'z' as double precision))^2,
               presence.player_id
      limit 40
    ) as peers
  ), '[]'::jsonb);
exception when foreign_key_violation then
  -- A concurrent logout may revoke the session between the check and the upsert.
  return null;
end;
$$;

revoke execute on function public.sync_campus_presence(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.sync_campus_presence(text, text, jsonb) to service_role;
