# Sécurité

## S1 (P0, corrigé) : TAGGO obtenu sans paiement
Un compte connecté enchaînait `create_order` → `reserve_taggo_for_order_id` → `assign_taggo_to_order_customer` → `activate_taggo` (reproduit en base locale). La migration `20261226000000` retire ces droits et l'INSERT sur `qr_codes`. Sans abonnement, la publication restait bloquée par `subscription_required` (lecture du code), mais le stock pouvait être vidé.

Contrôle à lancer sur chaque base (lecture seule) :
```sql
select q.public_id, q.owner_id, q.lifecycle_status, o.status, o.paid_at
from public.qr_codes q
left join public.taggo_assignments a on a.qr_code_id = q.id
left join public.orders o on o.id = a.order_id
where q.owner_id is not null and (o.id is null or o.paid_at is null);
```
Une ligne n'est pas forcément frauduleuse (brouillons créés par l'ancienne page, données de recette). Ne rien supprimer sans examen.

## Vérifié en base locale
RLS active sur toutes les tables `public` ; `anon` sans accès à `qr_codes` et `profiles` ; fonctions `SECURITY DEFINER` accessibles aux clients avec `search_path` fixé ; un client ne peut pas passer sa commande en `paid`.
## Vérifié dans le code
Signature Stripe sur corps brut ; idempotence des événements ; montant, devise et session revérifiés ; secret de cron comparé à temps constant ; destinations limitées à http/https (app et contrainte SQL).

## Risques résiduels
Limite de débit absente (P1) ; CSP non imposée (P2) ; `http:` et URL avec identifiants acceptées (P3) ; pas de modération des destinations (P1) ; sans `APP_URL`, les URL de retour suivent l'en-tête `host` (définir `APP_URL`).
