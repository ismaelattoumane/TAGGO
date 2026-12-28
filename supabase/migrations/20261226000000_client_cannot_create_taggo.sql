-- Un TAGGO ne peut plus être créé ni obtenu par un client hors paiement.
--
-- 1. Suppression de « Nouveau QR » : le client n'insère plus dans `qr_codes`.
-- 2. Les RPC de l'ancien parcours de commande (avant Stripe) permettaient à tout
--    compte connecté de réserver puis de s'attribuer un TAGGO du stock sans payer.
--
-- Aucune donnée n'est modifiée ni supprimée : seuls des droits sont retirés.
-- Le stock (`provision_taggo_stock`) et l'attribution après paiement
-- (`reserve_taggos_for_paid_order`) restent réservés à `service_role`.

revoke insert on table public.qr_codes from anon, authenticated;
drop policy if exists "Owners can insert their QR codes" on public.qr_codes;

revoke execute on function public.create_order() from public, anon, authenticated;
revoke execute on function public.reserve_taggo_for_order_id(uuid) from public, anon, authenticated;
revoke execute on function public.assign_taggo_to_order_customer(uuid, uuid) from public, anon, authenticated;
grant execute on function public.create_order() to service_role;
grant execute on function public.reserve_taggo_for_order_id(uuid) to service_role;
grant execute on function public.assign_taggo_to_order_customer(uuid, uuid) to service_role;

revoke execute on function public.activate_taggo(text) from public, anon;
grant execute on function public.activate_taggo(text) to authenticated, service_role;
