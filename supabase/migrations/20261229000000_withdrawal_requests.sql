-- Déclarations de rétractation en ligne (Code de la consommation, L. 221-21 et D. 221-5).
-- Chaque déclaration est conservée comme preuve de son contenu et de sa date.
-- Accès réservé au serveur ; la durée de conservation reste à définir.

create table if not exists public.withdrawal_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  full_name text not null check (char_length(full_name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 160),
  order_reference text not null check (char_length(order_reference) between 1 and 80),
  details text not null default '' check (char_length(details) <= 500),
  origin_hash text not null check (char_length(origin_hash) = 64),
  ack_sent_at timestamptz
);

create index if not exists withdrawal_requests_created_idx on public.withdrawal_requests (created_at);

alter table public.withdrawal_requests enable row level security;
revoke all on table public.withdrawal_requests from public, anon, authenticated;
grant all on table public.withdrawal_requests to service_role;

-- Enregistre une déclaration. Renvoie NULL au-delà des seuils anti-abus : le
-- formulaire ne doit pas servir à bombarder une adresse d'accusés de réception.
create or replace function public.record_withdrawal(
  p_full_name text, p_email text, p_order_reference text, p_details text, p_origin_hash text
)
returns public.withdrawal_requests
language plpgsql
security definer set search_path = public
as $$
declare
  created public.withdrawal_requests;
  since timestamptz := now() - interval '24 hours';
begin
  perform pg_advisory_xact_lock(hashtext('record_withdrawal'));

  if (select count(*) from public.withdrawal_requests where origin_hash = p_origin_hash and created_at > since) >= 10
     or (select count(*) from public.withdrawal_requests where lower(email) = lower(p_email) and created_at > since) >= 5
     or (select count(*) from public.withdrawal_requests where created_at > since) >= 200 then
    return null;
  end if;

  insert into public.withdrawal_requests (full_name, email, order_reference, details, origin_hash)
  values (p_full_name, p_email, p_order_reference, coalesce(p_details, ''), p_origin_hash)
  returning * into created;
  return created;
end;
$$;

revoke all on function public.record_withdrawal(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.record_withdrawal(text, text, text, text, text) to service_role;
