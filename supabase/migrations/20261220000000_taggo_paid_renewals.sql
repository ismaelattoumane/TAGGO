-- Renouvellement annuel payant d'un TAGGO (paiement unique Stripe).
--
-- Le navigateur ne décide jamais d'une date ni d'un statut. Le webhook Stripe,
-- après vérification de la signature, du propriétaire, du montant et de la devise,
-- appelle UNE fonction SQL : `apply_paid_taggo_renewal`. Elle est atomique et
-- idempotente (une session Stripe ne prolonge qu'une seule fois).
--
-- Pas de commande boutique ici : `orders` reste réservé aux achats de produits.
-- `subscription_renewals` garde la trace de chaque paiement de renouvellement.

create table if not exists public.subscription_renewals (
  id uuid primary key default gen_random_uuid(),
  -- Pas de suppression en cascade : la trace d'un paiement survit au TAGGO.
  qr_code_id uuid references public.qr_codes(id) on delete set null,
  -- Copie volontaire (sans clé étrangère) : preuve du compte payeur.
  owner_id uuid not null,
  stripe_session_id text not null unique,
  stripe_payment_intent_id text,
  stripe_price_id text not null,
  amount_cents integer not null check (amount_cents > 0),
  currency text not null check (currency = 'EUR'),
  period_started_at timestamptz not null,
  period_ends_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.subscription_renewals enable row level security;
-- Aucune politique : ni anon ni authenticated ne lisent cette table. Seul le
-- serveur (service_role, qui contourne la RLS) y accède.

revoke all on table public.subscription_renewals from anon, authenticated, service_role;
grant select, insert on table public.subscription_renewals to service_role;

create or replace function public.apply_paid_taggo_renewal(
  p_qr_id uuid,
  p_owner_id uuid,
  p_session_id text,
  p_payment_intent_id text,
  p_price_id text,
  p_amount_cents integer,
  p_currency text
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  current_sub public.subscriptions;
  starts timestamptz;
  renewed jsonb;
  ends timestamptz;
begin
  if p_qr_id is null or p_owner_id is null
     or coalesce(trim(p_session_id), '') = ''
     or coalesce(trim(p_price_id), '') = ''
     or p_amount_cents is null or p_amount_cents <= 0
     or upper(coalesce(p_currency, '')) <> 'EUR' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_request');
  end if;

  -- Verrou sur le TAGGO : deux webhooks simultanés se mettent à la queue.
  perform 1
  from public.qr_codes q
  where q.id = p_qr_id and q.owner_id = p_owner_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_owner');
  end if;

  -- Idempotence : cette session a déjà prolongé la période.
  if exists (
    select 1 from public.subscription_renewals r where r.stripe_session_id = p_session_id
  ) then
    return jsonb_build_object('ok', true, 'already_applied', true);
  end if;

  -- Renouvellement anticipé : la nouvelle année s'ajoute à la fin de la période
  -- encore valide, le client ne perd aucun jour. Sinon elle démarre maintenant.
  starts := now();
  select s.* into current_sub
  from public.subscriptions s
  where s.qr_code_id = p_qr_id;

  if found and current_sub.status = 'active' and current_sub.ends_at > now() then
    starts := current_sub.ends_at;
  end if;

  renewed := public.renew_taggo_subscription(p_qr_id, p_owner_id, starts, null, p_price_id);
  if coalesce((renewed ->> 'ok')::boolean, false) is not true then
    return renewed;
  end if;
  ends := (renewed ->> 'ends_at')::timestamptz;

  insert into public.subscription_renewals (
    qr_code_id, owner_id, stripe_session_id, stripe_payment_intent_id,
    stripe_price_id, amount_cents, currency, period_started_at, period_ends_at
  ) values (
    p_qr_id, p_owner_id, p_session_id, nullif(trim(coalesce(p_payment_intent_id, '')), ''),
    p_price_id, p_amount_cents, 'EUR', starts, ends
  );

  -- Rouvre la page publique d'un TAGGO expiré. Un TAGGO suspendu ou désactivé
  -- volontairement par son propriétaire n'est PAS rouvert par un paiement.
  update public.qr_codes q
  set lifecycle_status = 'active',
      status = 'active',
      updated_at = now()
  where q.id = p_qr_id
    and q.owner_id = p_owner_id
    and q.lifecycle_status = 'expired';

  return jsonb_build_object(
    'ok', true,
    'already_applied', false,
    'started_at', starts,
    'ends_at', ends
  );
end;
$$;

revoke all on function public.apply_paid_taggo_renewal(uuid, uuid, text, text, text, integer, text)
  from public, anon, authenticated;
grant execute on function public.apply_paid_taggo_renewal(uuid, uuid, text, text, text, integer, text)
  to service_role;
