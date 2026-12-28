begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(8);

-- Un TAGGO ne naît que côté serveur (stock, puis attribution après paiement).
select ok(not has_table_privilege('authenticated', 'public.qr_codes', 'insert'),
  'authenticated ne peut pas insérer dans qr_codes');
select ok(not has_function_privilege('authenticated', 'public.create_order()', 'execute'),
  'authenticated ne peut pas appeler create_order');
select ok(not has_function_privilege('authenticated', 'public.reserve_taggo_for_order_id(uuid)', 'execute'),
  'authenticated ne peut pas réserver un TAGGO du stock');
select ok(not has_function_privilege('authenticated', 'public.assign_taggo_to_order_customer(uuid, uuid)', 'execute'),
  'authenticated ne peut pas s’attribuer un TAGGO');
select ok(not has_function_privilege('anon', 'public.activate_taggo(text)', 'execute'),
  'anon ne peut pas activer un TAGGO');
select ok(has_function_privilege('authenticated', 'public.activate_taggo(text)', 'execute'),
  'le client garde l’activation de son TAGGO');

insert into auth.users (id, email, email_confirmed_at)
values ('99999999-9999-4999-8999-000000000080', 'stock-080@example.invalid', now());

set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"99999999-9999-4999-8999-000000000080"}';
select throws_ok(
  $$insert into public.qr_codes (owner_id, public_id, lifecycle_status)
    values ('99999999-9999-4999-8999-000000000080', 'TGG-FREE080', 'activated')$$,
  '42501', NULL, 'une requête directe ne crée pas de TAGGO');
select throws_ok($$select public.create_order()$$, '42501', NULL,
  'le parcours de commande sans paiement est fermé');

select * from finish();
rollback;
