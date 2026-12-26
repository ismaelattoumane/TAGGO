# Retour arrière

- Paiements : retirer `STRIPE_SECRET_KEY` puis redéployer (le paiement devient indisponible) ; désactiver les Payment Links éventuels. Ne pas supprimer le webhook : les paiements déjà faits doivent être traités.
- Application : Vercel → Deployments → version précédente → Instant Rollback.
- Base : pas de migration descendante. Corriger par une nouvelle migration ; restauration de sauvegarde en dernier recours, après export des commandes récentes.
- 20261226000000 ne touche aucune donnée. Ne pas l'annuler : cela rouvrirait la faille S1.
- Après incident : rapprocher Stripe et `orders`, puis lancer le cron de réconciliation.
