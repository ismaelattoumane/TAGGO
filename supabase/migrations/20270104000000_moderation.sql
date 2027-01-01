-- Modération : signalements de liens et journal des actions d'administration.
create table if not exists public.link_reports (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  code text not null check (char_length(code) between 4 and 24),
  reason text not null check (reason in ('phishing', 'offensive', 'illegal', 'privacy', 'other')),
  message text not null default '' check (char_length(message) <= 500),
  origin_hash text not null,
  resolved_at timestamptz
);
create table if not exists public.admin_audit (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  admin_id uuid not null,
  action text not null,
  details text not null default ''
);
alter table public.link_reports enable row level security;
alter table public.admin_audit enable row level security;
revoke all on table public.link_reports from public, anon, authenticated;
revoke all on table public.admin_audit from public, anon, authenticated;
grant all on table public.link_reports to service_role;
grant all on table public.admin_audit to service_role;
