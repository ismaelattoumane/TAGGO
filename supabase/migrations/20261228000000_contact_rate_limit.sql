-- Limite de débit du formulaire de contact.
-- Seule une empreinte salée de l'adresse IP est conservée, 24 heures au plus.

create table if not exists public.contact_attempts (
  id bigint generated always as identity primary key,
  key_hash text not null check (char_length(key_hash) = 64),
  created_at timestamptz not null default now()
);

create index if not exists contact_attempts_key_idx on public.contact_attempts (key_hash, created_at);

alter table public.contact_attempts enable row level security;
revoke all on table public.contact_attempts from public, anon, authenticated;
grant all on table public.contact_attempts to service_role;

-- Au plus 3 envois par heure et par origine, 80 par jour au total.
create or replace function public.register_contact_attempt(p_key_hash text)
returns boolean
language plpgsql
security definer set search_path = public
as $$
begin
  -- Sérialise les appels : sans verrou, des requêtes simultanées passeraient toutes.
  perform pg_advisory_xact_lock(hashtext('register_contact_attempt'));

  delete from public.contact_attempts where created_at < now() - interval '24 hours';

  if (select count(*) from public.contact_attempts
      where key_hash = p_key_hash and created_at > now() - interval '1 hour') >= 3
     or (select count(*) from public.contact_attempts) >= 80 then
    return false;
  end if;

  insert into public.contact_attempts (key_hash) values (p_key_hash);
  return true;
end;
$$;

revoke all on function public.register_contact_attempt(text) from public, anon, authenticated;
grant execute on function public.register_contact_attempt(text) to service_role;
