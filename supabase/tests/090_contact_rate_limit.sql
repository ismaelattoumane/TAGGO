begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(6);
delete from public.contact_attempts;

select ok(not has_function_privilege('authenticated', 'public.register_contact_attempt(text)', 'execute'),
  'un client ne peut pas appeler la limite');
select ok(not has_table_privilege('anon', 'public.contact_attempts', 'select'),
  'anon ne lit pas les empreintes');
select ok(public.register_contact_attempt(repeat('a', 64)), '1er envoi accepté');
select public.register_contact_attempt(repeat('a', 64));
select ok(public.register_contact_attempt(repeat('a', 64)), '3e envoi accepté');
select ok(not public.register_contact_attempt(repeat('a', 64)), '4e envoi refusé');
select ok(public.register_contact_attempt(repeat('b', 64)), 'une autre origine reste acceptée');

select * from finish();
rollback;
