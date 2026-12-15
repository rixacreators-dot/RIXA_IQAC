-- IQAC & NAAC Portal: table for portal data.
-- Run once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.
-- Each row holds one section of the portal (sops, moms, users, settings, ...).

create table if not exists public.portal_data (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- Keep the table private. The portal's local server uses the secret
-- (service_role) key, which bypasses RLS; the public anon key gets no access.
alter table public.portal_data enable row level security;
