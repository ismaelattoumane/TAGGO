# E-mails

Envoi par Resend (confirmation de commande et formulaire de contact). Un envoi en échec n'est pas retenté automatiquement.

| E-mail | Gabarit | Déclencheur |
|---|---|---|
| Confirmation de commande / paiement | oui | branché (webhook, cron), requête corrigée |
| Expédition, livraison, demande d'avis | oui | aucun (pas de suivi logistique) |
| Panier abandonné | oui | aucun ; marketing, consentement requis |
| Bienvenue | oui | aucun |
| Réinitialisation du mot de passe | oui + Supabase Auth | envoyé par Supabase Auth, configurer le SMTP |
| Abonnement : expire bientôt, expiré, renouvelé | oui | aucun |
| Contact | texte simple | branché (`/api/contact`) |
| Activation TAGGO, échec de paiement, suppression de compte | non | aucun |

Anti-doublon : `email_events` (`dedupe_key`). Avant envoi : domaine taggo.space vérifié chez Resend, SPF, DKIM, DMARC. Le prénom par défaut est « TAGGO » quand le profil est vide (à revoir).
