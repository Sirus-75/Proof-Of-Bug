-- ProofOfBug Ephemeral Session Schema for Supabase (PostgreSQL)
-- Run this in your Supabase SQL Editor when enabling SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY.

create table if not exists public.proof_sessions (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists proof_sessions_expires_at_idx
  on public.proof_sessions (expires_at);

-- Keep sessions private to the server's service_role key
alter table public.proof_sessions enable row level security;
