begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(5);
delete from public.withdrawal_requests;

select ok(not has_table_privilege('authenticated', 'public.withdrawal_requests', 'select'),
  'un client ne lit pas les déclarations');
select ok(not has_function_privilege('anon', 'public.record_withdrawal(text,text,text,text,text)', 'execute'),
  'anon passe obligatoirement par le serveur');
select isnt((public.record_withdrawal('Alex Test', 'alex@example.invalid', 'REF-1', '', repeat('a', 64))).id, null,
  'une déclaration est enregistrée');
select public.record_withdrawal('Alex Test', 'ALEX@example.invalid', 'REF-' || n, '', repeat('a', 64))
  from generate_series(2, 5) n;
select is((select count(*)::int from public.withdrawal_requests), 5, 'cinq déclarations par adresse et par jour');
select is((public.record_withdrawal('Alex Test', 'alex@example.invalid', 'REF-6', '', repeat('a', 64))).id, null,
  'la sixième est refusée');

select * from finish();
rollback;
