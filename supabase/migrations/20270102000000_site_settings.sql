-- Réglages du site modifiables depuis l'administration (bandeau d'annonce).
-- Lecture et écriture par le serveur uniquement ; le public passe par /api/catalog.
create table if not exists public.site_settings (
  key text primary key check (key in ('announcement')),
  value text not null default '' check (char_length(value) <= 200),
  updated_at timestamptz not null default now()
);
alter table public.site_settings enable row level security;
revoke all on table public.site_settings from public, anon, authenticated;
grant all on table public.site_settings to service_role;
