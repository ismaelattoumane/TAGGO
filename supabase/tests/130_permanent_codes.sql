begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(1);
select count(*) from public.provision_taggo_stock(1);
select throws_ok($$update public.qr_codes set public_id = 'TGG-CHANGED' where owner_id is null$$,
  '42501', 'taggo_public_id_is_permanent', 'le code imprimé ne change jamais');
select * from finish();
rollback;
