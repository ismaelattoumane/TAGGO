# Audit de pré-production TAGGO (26/12/2026)

Branche : `audit/pre-production-complet`, créée depuis `main` (d38a7a8).

## État général
- Staging : prêt après application de la migration `20261226000000`.
- Recette finale : à refaire après cette migration (achat, activation, configuration, renouvellement).
- **Production : NON PRÊT** (voir les P0 ouverts).

## Corrections antérieures
Les 12 branches `fix/*`, `feat/*`, `chore/*` listées (noindex, transfert, graphique, navigation, app-bar, schema-sql, profiles, analytics, grants, catalog-join, webhook recovery, CI) sont ancêtres de `main` ET de `staging`. Seul écart `main`/`staging` : le prix de test.

## Registre des problèmes
Détails de sécurité : AUDIT_SECURITE.md ; légal : AUDIT_RGPD_LEGAL.md.

| ID | Grav. | Fichier | Problème et impact | Correction | Statut / vérification | Action manuelle |
|---|---|---|---|---|---|---|
| S1 | P0 | migrations SQL | Tout compte pouvait obtenir un TAGGO sans payer | migration 20261226000000 | Corrigé ; reproduit avant, test 080 | `db push`, régénérer schema.sql, contrôle des données |
| F1 | P0 | api/_lib/orderEmailContext.ts | Requête PostgREST invalide (PGRST200) : aucun e-mail de commande possible | alias `product:products`, `variant:product_variants` | Corrigé ; vérifié sur PostgREST 12.2.3 local | vérifier au premier envoi |
| F2 | P0 | api/_lib/emailProvider.ts | Aucun fournisseur d'e-mails (Resend non intégré) | à développer | Corrigé : Resend intégré (28/12/2026) | tester un envoi réel |
| F3 | P0 | api/_lib/env.ts, stripeGateway.ts | Les clés `sk_live_` sont refusées par le code | ouverture explicite, production seule, à coder en dernier | Ouvert (garde volontaire) | décider du moment |
| F4 | P0 | src/features/shop/catalog.ts, product_variants | Prix officiels non définis | aucun prix inventé | Ouvert | fixer les prix |
| L1 | P0 | src/config/business.ts | Informations légales manquantes | placeholders conservés | Ouvert | compléter |
| L2 | P0 | boutique / compte | Pas de fonction de rétractation en ligne (obligatoire depuis le 19/06/2026) | `/retractation`, migration 20261229000000 | Développé ; non validé juridiquement | valider le périmètre avec un juriste, traiter les remboursements |
| L3 | P0 | content/legal | Textes non validés ; consentement à l'exécution immédiate du service non recueilli | durée et renouvellement décrits | Partiel | relecture juridique |
| E1 | P1 | ContactPage.tsx | Contact en `mailto:` seulement | API Resend avec anti-spam et limite de débit persistante | Corrigé (28/12/2026) | migration 20261228000000 |
| P1a | P1 | webhook.ts | Remboursements et litiges ignorés : le TAGGO reste actif | gérer `charge.refunded`, `charge.dispute.created` | Ouvert | définir la règle métier |
| P1b | P1 | api/ | Pas de limite de débit sur scan, checkout, renouvellement | limite persistante ou pare-feu Vercel | Ouvert | |
| SEO3 | P1 | PublicQrPage.tsx, vercel.json | `/t/<code>` indexable (données de profil) et canonique pointant vers l'accueil | noindex par défaut, décidé le 27/12/2026 | Corrigé ; test unitaire, en-tête non vérifié en ligne | vérifier l'en-tête après déploiement |
| P1d | P1 | compte | Pas de suppression de compte ni d'export | à développer ou procédure manuelle écrite | Ouvert | |
| P1e | P1 | destinations | Aucun signalement ni modération des liens (hameçonnage) | lien « signaler » et procédure | Ouvert | |
| S2 | P1 | App.tsx | Vercel Web Analytics recevait les adresses privées | filtre `beforeSend` + mention de confidentialité | Corrigé ; test unitaire | vérifier dans Vercel |
| S3 | P1 | vercel.json | Aucun en-tête de sécurité | en-têtes ajoutés ; CSP en Report-Only | Corrigé ; non vérifié en ligne | contrôler la console puis imposer la CSP |
| S4 | P1 | package-lock.json | 9 vulnérabilités (2 critiques) | mises à jour | Corrigé : `npm audit` = 0 | |
| C1 | P1 | FAQ, CGV | Transfert encore promis ; FAQ contraire au renouvellement réel | textes alignés | Corrigé | relire |
| SEO1 | P1 | public/sitemap.xml | Fichier statique masquant l'API, doublon et produit non vendu | supprimé ; brouillons exclus | Corrigé | définir `APP_URL` |
| U1 | P2 | router, dashboard | Page « Nouveau QR » | retirée, ancienne adresse redirigée | Corrigé | |
| U2 | P2 | PublicQrPage.tsx | « Retourner à l'accueil » menait à la connexion | lien corrigé | Corrigé | |
| SEO2 | P2 | runtime.ts, usePageSeo.ts, fichiers parasites | URL Vercel de repli, image de partage SVG, fichiers morts | corrigés / supprimés | Corrigé | |
| Q1 | P3 | SupabaseOrderRepository.ts | Méthodes de l'ancien parcours, désormais refusées par la base et non appelées par les pages | supprimer | Ouvert | |
| Q2 | P3 | dépôt | 17 avertissements de lint, anciennes branches, docs d'étapes périmées | nettoyer | Ouvert | |

## Vérifications exécutées
Avant : typecheck OK, lint 0 erreur/17 avertissements, 81 fichiers et 1055 tests OK, build OK, 9 vulnérabilités.
Après : voir la section « Résultats finaux » ajoutée en fin de fichier.
Base : 21 migrations rejouées sur PostgreSQL 16 local avec une imitation minimale de `auth` ; 8 fichiers pgTAP. Ce n'est pas la pile Supabase : `scripts/rls-http.test.mjs` (modifié) et `db:schema:check` n'ont pas été exécutés.

## Non vérifié
Navigateur réel, mobile, Lighthouse, lecteur d'écran, paiements Stripe, cron en ligne, DNS, tableaux de bord Vercel/Supabase/Stripe.

## Accessibilité
Pas d'audit dédié : présence de libellés, `aria-invalid`, lien d'évitement sur la page contact et tests existants seulement. À faire avant lancement (P1) : clavier, focus, contrastes, 320 px, animations réduites, axe.

## Observabilité
Logs Vercel, Supabase et Stripe ; activer les e-mails d'échec de webhook Stripe ; consulter chaque semaine `stripe_webhook_events` en statut `failed`/`rejected` et `email_events` ; surveillance de disponibilité gratuite sur `/` et `/api/stripe/config`.

## Résultats finaux (26/12/2026)
typecheck OK ; lint 0 erreur, 17 avertissements ; `check:api-esm` OK ; 84 fichiers et 1064 tests OK ; build OK (avertissement de taille) ; `npm audit` 0 vulnérabilité ; 8 fichiers pgTAP OK en base locale.
