# Variables d'environnement (aucune valeur ici)

| Variable | Côté | Secret | Rôle |
|---|---|---|---|
| VITE_SUPABASE_URL | navigateur | non | projet Supabase |
| VITE_SUPABASE_ANON_KEY | navigateur | non | clé publique |
| SUPABASE_URL | serveur | non | repli : VITE_SUPABASE_URL |
| SUPABASE_ANON_KEY | serveur | non | repli : VITE_SUPABASE_ANON_KEY |
| SUPABASE_SERVICE_ROLE_KEY | serveur | **oui** | jamais préfixée VITE_ |
| STRIPE_SECRET_KEY | serveur | **oui** | `sk_test_` seulement aujourd'hui |
| STRIPE_WEBHOOK_SECRET | serveur | **oui** | signature webhook |
| STRIPE_RENEWAL_PRICE_ID | serveur | non | prix annuel |
| APP_URL | serveur | non | liens, retours, sitemap |
| CRON_SECRET | serveur | **oui** | tâche planifiée |
| EMAIL_PROVIDER_NAME | serveur | non | `resend` |
| EMAIL_PROVIDER_API_KEY | serveur | **oui** | clé Resend (`RESEND_API_KEY` acceptée) |
| EMAIL_FROM | serveur | non | expéditeur, facultatif |

Les valeurs Production et Preview doivent pointer vers des projets distincts.
