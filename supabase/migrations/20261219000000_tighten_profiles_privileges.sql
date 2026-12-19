-- Resserre les droits de l'API de données sur public.profiles.
--
-- Constat : la migration 20261214000000 reproduisait l'ancien état de la
-- plateforme, donc `anon` avait SELECT/INSERT/UPDATE/DELETE sur profiles. La RLS
-- (auth.uid() = id) les rendait inopérants, mais un droit inutile reste une
-- défense de moins : une policy ajoutée par erreur exposerait les e-mails.
--
-- Après cette migration :
--   anon          : aucun droit (les profils ne sont jamais publics ; la page
--                   publique passe par public_profiles).
--   authenticated : SELECT, INSERT, UPDATE (lire, créer et modifier son profil).
--                   Plus de DELETE : aucune policy ne l'autorisait et
--                   l'application ne supprime jamais de profil par l'API ; la
--                   suppression d'un compte passe par la cascade de auth.users.
--   service_role  : inchangé.

revoke all on table public.profiles from anon;
revoke delete on table public.profiles from authenticated;
