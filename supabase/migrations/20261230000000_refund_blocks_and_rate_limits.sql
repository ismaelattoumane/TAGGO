-- 1. Suspension après remboursement total : le client ne peut pas la lever.
--    Pour lever : delete from public.taggo_blocks where qr_code_id = '...';
create table if not exists public.taggo_blocks (
  qr_code_id uuid primary key references public.qr_codes (id) on delete cascade,
  reason text not null,
  created_at timestamptz not null default now()
);
alter table public.taggo_blocks enable row level security;
revoke all on table public.taggo_blocks from public, anon, authenticated;
grant all on table public.taggo_blocks to service_role;

create or replace function public.taggo_subscription_allows_public(p_qr_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select not exists (select 1 from public.taggo_blocks b where b.qr_code_id = p_qr_id)
    and exists (
      select 1 from public.subscriptions s
      where s.qr_code_id = p_qr_id and s.status = 'active'
        and s.ends_at is not null and s.ends_at > now()
    );
$$;

create or replace function public.block_taggos_for_refund(p_payment_intent text)
returns integer language plpgsql security definer set search_path = public
as $$
declare blocked integer;
begin
  insert into public.taggo_blocks (qr_code_id, reason)
  select a.qr_code_id, 'refund'
  from public.orders o
  join public.taggo_assignments a on a.order_id = o.id
  where p_payment_intent <> '' and o.stripe_payment_intent_id = p_payment_intent
  on conflict (qr_code_id) do nothing;
  get diagnostics blocked = row_count;
  return blocked;
end;
$$;
revoke all on function public.block_taggos_for_refund(text) from public, anon, authenticated;
grant execute on function public.block_taggos_for_refund(text) to service_role;

-- 2. Limite de débit partagée (paiement, scans). Empreintes gardées 24 h au plus.
create table if not exists public.rate_limit_hits (
  id bigint generated always as identity primary key,
  bucket text not null,
  key_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_limit_hits_idx on public.rate_limit_hits (bucket, key_hash, created_at);
alter table public.rate_limit_hits enable row level security;
revoke all on table public.rate_limit_hits from public, anon, authenticated;
grant all on table public.rate_limit_hits to service_role;

create or replace function public.register_rate_limit_hit(p_bucket text, p_key_hash text, p_max integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_bucket || p_key_hash));
  delete from public.rate_limit_hits where created_at < now() - interval '24 hours';
  if (select count(*) from public.rate_limit_hits
      where bucket = p_bucket and key_hash = p_key_hash
        and created_at > now() - make_interval(secs => p_window_seconds)) >= p_max then
    return false;
  end if;
  insert into public.rate_limit_hits (bucket, key_hash) values (p_bucket, p_key_hash);
  return true;
end;
$$;
revoke all on function public.register_rate_limit_hit(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.register_rate_limit_hit(text, text, integer, integer) to service_role;
