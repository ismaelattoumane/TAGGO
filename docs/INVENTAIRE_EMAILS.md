# E-mails

Envoi par Resend (confirmation de commande et formulaire de contact). Un envoi en échec n'est pas retenté automatiquement.

| E-mail | Déclencheur |
|---|---|
| Confirmation de commande | webhook Stripe, repris par le cron |
| Abonnement renouvelé | webhook Stripe |
| Abonnement : expire dans 30 jours, expiré | cron quotidien |
| Bienvenue | cron quotidien (compte confirmé, créé depuis moins de 7 jours) |
| Expédié, livré | `POST /api/orders/notify`, à la main (Bearer CRON_SECRET) |
| Contact | `/api/contact` |
| Accusé de réception de rétractation, avis à l'exploitant | `/api/withdrawal` (accusé retenté par le cron) |
| Confirmation d'inscription, mot de passe | Supabase Auth (SMTP à régler sur Resend) |
| Demande d'avis, panier abandonné | non branchés : sollicitation commerciale, consentement non recueilli |

Les crons Vercel ne s'exécutent que sur le déploiement Production : sur le staging, appeler
`GET /api/cron/reconcile-paid-orders` avec `Authorization: Bearer <CRON_SECRET>`.

Anti-doublon : `email_events` (`dedupe_key`). Avant envoi : domaine taggo.space vérifié chez Resend, SPF, DKIM, DMARC. Le prénom par défaut est « TAGGO » quand le profil est vide (à revoir).
