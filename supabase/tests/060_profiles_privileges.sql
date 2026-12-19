begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(14);

-- anon : aucun droit sur les profils (les e-mails ne sont jamais publics).
select ok(not has_table_privilege('anon', 'public.profiles', 'select'), 'anon ne peut pas lire profiles');
select ok(not has_table_privilege('anon', 'public.profiles', 'insert'), 'anon ne peut pas insérer dans profiles');
select ok(not has_table_privilege('anon', 'public.profiles', 'update'), 'anon ne peut pas modifier profiles');
select ok(not has_table_privilege('anon', 'public.profiles', 'delete'), 'anon ne peut pas supprimer dans profiles');

-- authenticated : lire, créer et modifier son profil, jamais supprimer.
select ok(has_table_privilege('authenticated', 'public.profiles', 'select'), 'authenticated lit son profil');
select ok(has_table_privilege('authenticated', 'public.profiles', 'insert'), 'authenticated crée son profil');
select ok(has_table_privilege('authenticated', 'public.profiles', 'update'), 'authenticated modifie son profil');
select ok(not has_table_privilege('authenticated', 'public.profiles', 'delete'), 'authenticated ne supprime pas de profil');

-- service_role garde tout.
select ok(
  has_table_privilege('service_role', 'public.profiles', 'select, insert, update, delete'),
  'service_role garde tous ses droits sur profiles'
);

-- La vue publique reste lisible par anon : le durcissement ne doit pas la casser.
select ok(has_table_privilege('anon', 'public.public_profiles', 'select'), 'anon lit toujours public_profiles');

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
values ('66666666-6666-4666-8666-000000000066', 'profil-160@example.invalid', now(), '{"full_name":"Profil"}');

set local role anon;
select throws_ok($$select * from public.profiles$$, '42501', NULL, 'une lecture anonyme de profiles est refusée (42501)');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"66666666-6666-4666-8666-000000000066"}';
select is(
  (select full_name from public.profiles where id = '66666666-6666-4666-8666-000000000066'),
  'Profil',
  'l’inscription crée un profil que son propriétaire lit toujours'
);
select lives_ok(
  $$update public.profiles set full_name = 'Profil modifié' where id = '66666666-6666-4666-8666-000000000066'$$,
  'le propriétaire modifie toujours son profil'
);
select throws_ok(
  $$delete from public.profiles where id = '66666666-6666-4666-8666-000000000066'$$,
  '42501', NULL, 'un utilisateur ne peut pas supprimer son profil par l’API'
);

select * from finish();
rollback;
