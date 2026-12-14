-- =============================================================================
-- Droits explicites de l'API de données (anon / authenticated / service_role)
-- =============================================================================
--
-- POURQUOI
-- --------
-- Jusqu'au 30 mai 2026, Supabase accordait automatiquement ALL sur toute nouvelle
-- table, séquence et fonction du schéma `public` à `anon`, `authenticated` et
-- `service_role` (privilèges par défaut). Les migrations de TAGGO s'appuyaient sur
-- ce comportement et ne retiraient ensuite que ce qui devait l'être.
--
-- Les projets créés depuis ne reçoivent plus ces droits : sur un projet neuf, la
-- clé serveur et les utilisateurs connectés prennent un 403 (`42501`) sur chaque
-- table (`permission denied for table ...`).
--
-- CE QUE FAIT CETTE MIGRATION
-- ---------------------------
-- Elle écrit EXPLICITEMENT l'état de privilèges que les migrations précédentes
-- produisaient sous l'ancien comportement, objet par objet. Elle est sans effet
-- fonctionnel sur un projet ancien et complète un projet récent.
--
-- Deux écarts volontaires avec l'ancien état, tous deux plus restrictifs :
--   * TRUNCATE, REFERENCES et TRIGGER ne sont plus accordés à anon, authenticated
--     ni service_role. L'API de données ne les utilise pas (PostgREST n'expose pas
--     TRUNCATE) ; ils n'étaient là que par héritage du « GRANT ALL » par défaut.
--   * Les vues sont en lecture seule (SELECT) pour les trois rôles.
--
-- Les droits de ligne restent régis par la RLS ; rien n'est modifié à ce niveau.
--
-- RÈGLE POUR LA SUITE
-- -------------------
-- Toute nouvelle table, séquence ou fonction de `public` doit recevoir ses GRANT
-- dans sa propre migration ; `src/lib/dataApiGrants.test.ts` le vérifie.
-- Ne pas utiliser `grant ... on all tables` : cela annulerait les REVOKE de
-- durcissement ci-dessous.

grant usage on schema public to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Tables et vues
-- ---------------------------------------------------------------------------

revoke all on table public.email_events from anon, authenticated, service_role;
grant select, insert, update, delete on table public.email_events to service_role;

revoke all on table public.order_items from anon, authenticated, service_role;
grant select on table public.order_items to anon;
grant select on table public.order_items to authenticated;
grant select, insert, update, delete on table public.order_items to service_role;

revoke all on table public.orders from anon, authenticated, service_role;
grant select, insert, delete on table public.orders to authenticated;
grant select, insert, update, delete on table public.orders to service_role;
grant update (status) on table public.orders to authenticated;

revoke all on table public.product_variants from anon, authenticated, service_role;
grant select on table public.product_variants to anon;
grant select on table public.product_variants to authenticated;
grant select, insert, update, delete on table public.product_variants to service_role;

revoke all on table public.products from anon, authenticated, service_role;
grant select on table public.products to anon;
grant select on table public.products to authenticated;
grant select, insert, update, delete on table public.products to service_role;

revoke all on table public.profiles from anon, authenticated, service_role;
grant select, insert, update, delete on table public.profiles to anon;
grant select, insert, update, delete on table public.profiles to authenticated;
grant select, insert, update, delete on table public.profiles to service_role;

revoke all on table public.public_profiles from anon, authenticated, service_role;
grant select on table public.public_profiles to anon;
grant select, insert, update, delete on table public.public_profiles to authenticated;
grant select, insert, update, delete on table public.public_profiles to service_role;

revoke all on table public.public_taggo_cards from anon, authenticated, service_role;
grant select on table public.public_taggo_cards to anon;
grant select on table public.public_taggo_cards to authenticated;
grant select on table public.public_taggo_cards to service_role;

revoke all on table public.qr_codes from anon, authenticated, service_role;
grant select, insert, delete on table public.qr_codes to authenticated;
grant select, insert, update, delete on table public.qr_codes to service_role;
grant update (destination_url, title, description) on table public.qr_codes to authenticated;

revoke all on table public.stripe_webhook_events from anon, authenticated, service_role;
grant select, insert, update, delete on table public.stripe_webhook_events to service_role;

revoke all on table public.subscriptions from anon, authenticated, service_role;
grant select on table public.subscriptions to authenticated;
grant select, insert, update, delete on table public.subscriptions to service_role;

revoke all on table public.subscriptions_unattached_archive from anon, authenticated, service_role;
grant select, insert, update, delete on table public.subscriptions_unattached_archive to service_role;

revoke all on table public.taggo_assignments from anon, authenticated, service_role;
grant select, insert, update, delete on table public.taggo_assignments to service_role;

revoke all on table public.taggo_scan_settings from anon, authenticated, service_role;
grant select, insert, update, delete on table public.taggo_scan_settings to service_role;

revoke all on table public.taggo_scans from anon, authenticated, service_role;
grant select on table public.taggo_scans to authenticated;
grant select, insert, update, delete on table public.taggo_scans to service_role;

-- ---------------------------------------------------------------------------
-- Fonctions (EXECUTE explicite ; PUBLIC n'en garde aucun)
-- ---------------------------------------------------------------------------

revoke all on function public.activate_taggo(text) from public, anon, authenticated, service_role;
grant execute on function public.activate_taggo(text) to anon, authenticated, service_role;

revoke all on function public.assign_taggo_to_customer(text,uuid) from public, anon, authenticated, service_role;
grant execute on function public.assign_taggo_to_customer(text,uuid) to service_role;

revoke all on function public.assign_taggo_to_order_customer(uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function public.assign_taggo_to_order_customer(uuid,uuid) to authenticated, service_role;

revoke all on function public.assign_taggo_to_user(uuid) from public, anon, authenticated, service_role;
grant execute on function public.assign_taggo_to_user(uuid) to service_role;

revoke all on function public.begin_email_event(text,text,uuid,text,integer) from public, anon, authenticated, service_role;
grant execute on function public.begin_email_event(text,text,uuid,text,integer) to service_role;

revoke all on function public.begin_stripe_event(text,text,uuid) from public, anon, authenticated, service_role;
grant execute on function public.begin_stripe_event(text,text,uuid) to service_role;

revoke all on function public.create_order() from public, anon, authenticated, service_role;
grant execute on function public.create_order() to authenticated, service_role;

revoke all on function public.create_shop_order(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.create_shop_order(jsonb) to authenticated, service_role;

revoke all on function public.expire_due_taggo_subscriptions() from public, anon, authenticated, service_role;
grant execute on function public.expire_due_taggo_subscriptions() to service_role;

revoke all on function public.finish_email_event(text,text,text) from public, anon, authenticated, service_role;
grant execute on function public.finish_email_event(text,text,text) to service_role;

revoke all on function public.finish_stripe_event(text,text,text) from public, anon, authenticated, service_role;
grant execute on function public.finish_stripe_event(text,text,text) to service_role;

revoke all on function public.generate_taggo_public_id() from public, anon, authenticated, service_role;
grant execute on function public.generate_taggo_public_id() to service_role;

revoke all on function public.get_confirmed_order_recipient(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_confirmed_order_recipient(uuid) to service_role;

revoke all on function public.get_public_taggo_state(text) from public, anon, authenticated, service_role;
grant execute on function public.get_public_taggo_state(text) to anon, authenticated, service_role;

revoke all on function public.get_shop_order_payment_status(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_shop_order_payment_status(uuid) to authenticated, service_role;

revoke all on function public.get_taggo_scan_stats(uuid,uuid,integer,text) from public, anon, authenticated, service_role;
grant execute on function public.get_taggo_scan_stats(uuid,uuid,integer,text) to service_role;

revoke all on function public.get_taggo_subscription_status(uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_taggo_subscription_status(uuid,uuid) to service_role;

revoke all on function public.grant_included_taggo_period(uuid,timestamp with time zone) from public, anon, authenticated, service_role;
grant execute on function public.grant_included_taggo_period(uuid,timestamp with time zone) to service_role;

revoke all on function public.handle_new_user() from public, anon, authenticated, service_role;

revoke all on function public.list_paid_orders_pending_taggos(integer) from public, anon, authenticated, service_role;
grant execute on function public.list_paid_orders_pending_taggos(integer) to service_role;

revoke all on function public.mark_shop_order_paid(uuid,text,text,integer,text) from public, anon, authenticated, service_role;
grant execute on function public.mark_shop_order_paid(uuid,text,text,integer,text) to service_role;

revoke all on function public.prevent_taggo_delete_if_in_use() from public, anon, authenticated, service_role;

revoke all on function public.protect_profile_email() from public, anon, authenticated, service_role;

revoke all on function public.protect_qr_codes_server_fields() from public, anon, authenticated, service_role;

revoke all on function public.provision_taggo_stock(integer) from public, anon, authenticated, service_role;
grant execute on function public.provision_taggo_stock(integer) to service_role;

revoke all on function public.public_taggo_is_visible(uuid) from public, anon, authenticated, service_role;
grant execute on function public.public_taggo_is_visible(uuid) to anon, authenticated, service_role;

revoke all on function public.reactivate_taggo_subscription(uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function public.reactivate_taggo_subscription(uuid,uuid) to service_role;

revoke all on function public.record_taggo_scan(text) from public, anon, authenticated, service_role;
grant execute on function public.record_taggo_scan(text) to service_role;

revoke all on function public.renew_taggo_subscription(uuid,uuid,timestamp with time zone,text,text) from public, anon, authenticated, service_role;
grant execute on function public.renew_taggo_subscription(uuid,uuid,timestamp with time zone,text,text) to service_role;

revoke all on function public.reserve_taggo_for_order(text,text) from public, anon, authenticated, service_role;
grant execute on function public.reserve_taggo_for_order(text,text) to service_role;

revoke all on function public.reserve_taggo_for_order_id(uuid) from public, anon, authenticated, service_role;
grant execute on function public.reserve_taggo_for_order_id(uuid) to authenticated, service_role;

revoke all on function public.reserve_taggos_for_paid_order(uuid,integer) from public, anon, authenticated, service_role;
grant execute on function public.reserve_taggos_for_paid_order(uuid,integer) to service_role;

revoke all on function public.set_taggo_auto_renew(uuid,uuid,boolean) from public, anon, authenticated, service_role;
grant execute on function public.set_taggo_auto_renew(uuid,uuid,boolean) to service_role;

revoke all on function public.set_taggo_status(uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.set_taggo_status(uuid,text) to authenticated, service_role;

revoke all on function public.sync_profile_email_from_auth() from public, anon, authenticated, service_role;

revoke all on function public.taggo_is_owned_by_current_user(uuid) from public, anon, authenticated, service_role;
grant execute on function public.taggo_is_owned_by_current_user(uuid) to anon, authenticated, service_role;

revoke all on function public.taggo_subscription_allows_public(uuid) from public, anon, authenticated, service_role;
grant execute on function public.taggo_subscription_allows_public(uuid) to anon, authenticated, service_role;

revoke all on function public.transition_taggo(uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.transition_taggo(uuid,text) to authenticated, service_role;
