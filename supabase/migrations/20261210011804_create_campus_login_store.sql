create table public.campus_sessions (
  token_hash text primary key,
  kind text not null check (kind in ('student', 'admin')),
  account_id text not null,
  expires_at timestamptz not null
);

create index campus_sessions_expires_at_idx on public.campus_sessions (expires_at);
alter table public.campus_sessions enable row level security;
revoke all on table public.campus_sessions from public, anon, authenticated, service_role;
grant select, insert, delete on table public.campus_sessions to service_role;

create function public.replace_campus_session(
  previous_token_hash text, next_token_hash text, session_kind text,
  session_account text, session_expires_at timestamptz
) returns void language sql set search_path = '' as $$
  delete from public.campus_sessions
  where expires_at <= now() or (token_hash = previous_token_hash and kind = session_kind);

  insert into public.campus_sessions (token_hash, kind, account_id, expires_at)
  values (next_token_hash, session_kind, session_account, session_expires_at);
$$;

revoke execute on function public.replace_campus_session(text, text, text, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.replace_campus_session(text, text, text, text, timestamptz) to service_role;

create table public.campus_admin_login_attempts (
  client_hash text primary key,
  attempts integer not null,
  resets_at timestamptz not null
);

create index campus_admin_login_attempts_resets_at_idx on public.campus_admin_login_attempts (resets_at);
alter table public.campus_admin_login_attempts enable row level security;
revoke all on table public.campus_admin_login_attempts from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.campus_admin_login_attempts to service_role;

create function public.claim_campus_admin_attempt(request_client_hash text)
returns integer language plpgsql set search_path = '' as $$
declare
  expiry timestamptz;
begin
  delete from public.campus_admin_login_attempts where resets_at <= now();

  insert into public.campus_admin_login_attempts as counters (client_hash, attempts, resets_at)
  values (request_client_hash, 1, now() + interval '5 minutes')
  on conflict (client_hash) do update
    set attempts = counters.attempts + 1
    where counters.attempts < 6;

  if found then
    return 0;
  end if;

  select resets_at into expiry from public.campus_admin_login_attempts
  where client_hash = request_client_hash;
  return greatest(1, ceil(extract(epoch from expiry - now()))::integer);
end;
$$;

revoke execute on function public.claim_campus_admin_attempt(text) from public, anon, authenticated;
grant execute on function public.claim_campus_admin_attempt(text) to service_role;
