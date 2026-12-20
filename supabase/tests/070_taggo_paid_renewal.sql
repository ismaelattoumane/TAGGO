begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(18);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('77777777-7777-4777-8777-000000000077', 'renew-owner@example.invalid', now(), '{"full_name":"Owner"}'),
  ('88888888-8888-4888-8888-000000000088', 'renew-other@example.invalid', now(), '{"full_name":"Other"}');

-- A : TAGGO expiré. B : TAGGO actif qui expire dans 10 jours. C : TAGGO suspendu à la main.
insert into public.qr_codes (id, public_id, status, is_public, title, destination_url) values
  ('a0a0a0a0-0000-4000-8000-00000000000a', 'TGG-RENEWA1', 'draft', false, 'A', 'https://example.com/a'),
  ('b0b0b0b0-0000-4000-8000-00000000000b', 'TGG-RENEWB1', 'draft', false, 'B', 'https://example.com/b'),
  ('c0c0c0c0-0000-4000-8000-00000000000c', 'TGG-RENEWC1', 'draft', false, 'C', 'https://example.com/c');

-- Un TAGGO naît draft ; l'état voulu est posé ensuite, comme le ferait le serveur.
update public.qr_codes set owner_id = '77777777-7777-4777-8777-000000000077',
  status = 'inactive', lifecycle_status = 'expired' where id = 'a0a0a0a0-0000-4000-8000-00000000000a';
update public.qr_codes set owner_id = '77777777-7777-4777-8777-000000000077',
  status = 'active', is_public = true, lifecycle_status = 'active' where id = 'b0b0b0b0-0000-4000-8000-00000000000b';
update public.qr_codes set owner_id = '77777777-7777-4777-8777-000000000077',
  status = 'inactive', lifecycle_status = 'suspended' where id = 'c0c0c0c0-0000-4000-8000-00000000000c';

insert into public.subscriptions (qr_code_id, user_id, status, plan_name, source, started_at, ends_at, expired_at) values
  ('a0a0a0a0-0000-4000-8000-00000000000a', '77777777-7777-4777-8777-000000000077', 'expired', 'taggo_annual', 'included', now() - interval '400 days', now() - interval '35 days', now() - interval '35 days'),
  ('b0b0b0b0-0000-4000-8000-00000000000b', '77777777-7777-4777-8777-000000000077', 'active',  'taggo_annual', 'included', now() - interval '355 days', now() + interval '10 days', null),
  ('c0c0c0c0-0000-4000-8000-00000000000c', '77777777-7777-4777-8777-000000000077', 'expired', 'taggo_annual', 'included', now() - interval '400 days', now() - interval '35 days', now() - interval '35 days');

-- Droits : seul le serveur appelle la fonction.
select ok(not has_function_privilege('anon', 'public.apply_paid_taggo_renewal(uuid,uuid,text,text,text,integer,text)', 'execute'), 'anon ne peut pas appeler apply_paid_taggo_renewal');
select ok(not has_function_privilege('authenticated', 'public.apply_paid_taggo_renewal(uuid,uuid,text,text,text,integer,text)', 'execute'), 'authenticated ne peut pas appeler apply_paid_taggo_renewal');
select ok(not has_table_privilege('authenticated', 'public.subscription_renewals', 'select'), 'authenticated ne lit pas subscription_renewals');
select ok(not has_table_privilege('anon', 'public.subscription_renewals', 'select'), 'anon ne lit pas subscription_renewals');

-- Refus : mauvais propriétaire, devise ou montant invalide.
select is(public.apply_paid_taggo_renewal('a0a0a0a0-0000-4000-8000-00000000000a', '88888888-8888-4888-8888-000000000088', 'cs_test_other', 'pi_1', 'price_x', 1000, 'EUR') ->> 'reason', 'not_owner', 'un autre compte ne renouvelle pas ce TAGGO');
select is(public.apply_paid_taggo_renewal('a0a0a0a0-0000-4000-8000-00000000000a', '77777777-7777-4777-8777-000000000077', 'cs_test_usd', 'pi_1', 'price_x', 1000, 'USD') ->> 'reason', 'invalid_request', 'une devise autre que EUR est refusée');
select is(public.apply_paid_taggo_renewal('a0a0a0a0-0000-4000-8000-00000000000a', '77777777-7777-4777-8777-000000000077', 'cs_test_zero', 'pi_1', 'price_x', 0, 'EUR') ->> 'reason', 'invalid_request', 'un montant nul est refusé');
select is((select count(*)::int from public.subscription_renewals), 0, 'aucun refus n’écrit de trace de paiement');

-- A : TAGGO expiré, la période repart de maintenant et la page se rouvre.
select is((public.apply_paid_taggo_renewal('a0a0a0a0-0000-4000-8000-00000000000a', '77777777-7777-4777-8777-000000000077', 'cs_test_a', 'pi_a', 'price_x', 1000, 'EUR') ->> 'ok')::boolean, true, 'le renouvellement d’un TAGGO expiré réussit');
select is((select lifecycle_status from public.qr_codes where id = 'a0a0a0a0-0000-4000-8000-00000000000a'), 'active', 'le TAGGO expiré est de nouveau actif');
select ok((select s.status = 'active' and s.source = 'renewal' and s.ends_at > now() + interval '364 days' from public.subscriptions s where s.qr_code_id = 'a0a0a0a0-0000-4000-8000-00000000000a'), 'la période est active, d’origine renouvellement, et dure un an');

-- Idempotence : la même session ne prolonge qu’une fois.
select is(
  (select ends_at from public.subscriptions where qr_code_id = 'a0a0a0a0-0000-4000-8000-00000000000a'),
  (select ends_at from public.subscriptions where qr_code_id = 'a0a0a0a0-0000-4000-8000-00000000000a' and public.apply_paid_taggo_renewal('a0a0a0a0-0000-4000-8000-00000000000a', '77777777-7777-4777-8777-000000000077', 'cs_test_a', 'pi_a', 'price_x', 1000, 'EUR') is not null),
  'rejouer la même session ne déplace aucune date'
);
select is((select count(*)::int from public.subscription_renewals where stripe_session_id = 'cs_test_a'), 1, 'un seul enregistrement par session Stripe');

-- B : renouvellement anticipé, la nouvelle année s’ajoute à la fin actuelle.
select is((public.apply_paid_taggo_renewal('b0b0b0b0-0000-4000-8000-00000000000b', '77777777-7777-4777-8777-000000000077', 'cs_test_b', 'pi_b', 'price_x', 1000, 'EUR') ->> 'ok')::boolean, true, 'le renouvellement anticipé réussit');
select ok((select s.ends_at > now() + interval '374 days' and s.ends_at < now() + interval '377 days' from public.subscriptions s where s.qr_code_id = 'b0b0b0b0-0000-4000-8000-00000000000b'), 'la nouvelle fin = ancienne fin + 1 an (aucun jour perdu)');
select ok(public.taggo_subscription_allows_public('b0b0b0b0-0000-4000-8000-00000000000b'), 'la page publique reste ouverte pendant le renouvellement anticipé');

-- C : un TAGGO suspendu à la main n’est pas rouvert par un paiement.
select is((public.apply_paid_taggo_renewal('c0c0c0c0-0000-4000-8000-00000000000c', '77777777-7777-4777-8777-000000000077', 'cs_test_c', 'pi_c', 'price_x', 1000, 'EUR') ->> 'ok')::boolean, true, 'le paiement d’un TAGGO suspendu est enregistré');
select is((select lifecycle_status from public.qr_codes where id = 'c0c0c0c0-0000-4000-8000-00000000000c'), 'suspended', 'mais un TAGGO suspendu n’est pas rouvert');

select * from finish();
rollback;
