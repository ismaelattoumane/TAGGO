begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(3);
select ok(not has_table_privilege('authenticated', 'public.admin_users', 'insert'), 'personne ne se nomme administrateur');
select ok(not has_table_privilege('authenticated', 'public.admin_users', 'select'), 'la liste reste privée');
select ok(not has_table_privilege('authenticated', 'public.order_shipments', 'update'), 'un client ne modifie pas une expédition');
select * from finish();
rollback;
