create table public.campus_store (
  id smallint primary key check (id = 1),
  revision uuid not null default gen_random_uuid(),
  data jsonb not null check (jsonb_typeof(data) = 'object')
);

alter table public.campus_store enable row level security;

revoke all on table public.campus_store from public, anon, authenticated, service_role;
grant select, insert, update on table public.campus_store to service_role;
