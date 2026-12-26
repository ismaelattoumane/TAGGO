# Mise en production (dans l'ordre ; arrêter au premier contrôle en échec)

1. Fermer les P0 de AUDIT_PRE_PRODUCTION.md.
2. Recette staging avec la migration 20261226000000 ; lancer le contrôle SQL de AUDIT_SECURITE.md.
3. Supabase Production : nouveau projet, région UE, `supabase db push`, RLS vérifiée, prix NULL puis prix officiels, stock par `provision_taggo_stock`, aucun compte de test. Auth : Site URL, redirections `/login` et `/reset-password`, confirmation d'e-mail, SMTP, modèles.
4. Sauvegardes : vérifier ce qu'offre le plan ; sinon `pg_dump` régulier chiffré hors dépôt ; tester une restauration.
5. Resend : domaine, SPF, DKIM, DMARC, clé serveur, envoi réel testé.
6. Vercel Production : branche `main`, variables (INVENTAIRE), `APP_URL=https://taggo.space`, domaine et HTTPS, cron visible et exécuté une fois, en-têtes vérifiés, console sans violation CSP, sitemap et robots.
7. Stripe Live (en dernier) : compte vérifié, produit, prix de renouvellement, webhook `https://taggo.space/api/stripe/webhook` (`checkout.session.completed`, `checkout.session.async_payment_succeeded`), secrets Live, e-mails d'alerte et reçus.
8. Ouverture : un achat réel autorisé par le responsable, remboursé ensuite ; contrôler commande, TAGGO, e-mail.

Critères de blocage : paiement sans TAGGO, e-mail absent, accès à des données d'autrui, montant différent de celui affiché.
