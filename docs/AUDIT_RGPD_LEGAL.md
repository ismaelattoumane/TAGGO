# RGPD et légal (audit technique, pas une validation juridique)

## Informations manquantes (`src/config/business.ts`, champs à `null`)
Forme juridique, capital, SIRET/SIREN (et RCS ou RNE), TVA, adresse, téléphone, directeur de publication, hébergeur (nom, adresse, téléphone), médiateur (nom, site, contact), adresse de retour, matière, certifications, guide des tailles, politique de retour, prestataire et moyens de paiement, prix de l'abonnement, transporteur, délais.

## Traitements
| Traitement | Données | Sous-traitant | Base envisagée | Conservation |
|---|---|---|---|---|
| Compte | e-mail, nom | Supabase | contrat | non définie après suppression |
| Commandes, paiement | lignes, montants, identifiants Stripe | Stripe, Supabase | contrat, obligation comptable | à définir |
| Scans | TAGGO, date | Supabase | à valider | non définie |
| Profils publics | contenus saisis | Supabase, Vercel | contrat | vie du TAGGO |
| E-mails | adresse, commande | Resend (prévu) | contrat | non définie |
| Google Analytics | navigation | Google | consentement | cookies jusqu'à 2 ans |
| Vercel Web Analytics | pages publiques | Vercel | à valider | à vérifier |
| Logs | technique | Vercel, Supabase | intérêt légitime | selon l'offre |

Transferts hors UE : à vérifier pour chaque prestataire (contrats de sous-traitance à conserver). Droits : par e-mail uniquement ; aucun outil de suppression ou d'export.

## Cookies
Google Analytics chargé après acceptation seulement, en production, hors pages privées (code et tests). Équivalence visuelle refuser/accepter et retrait : à contrôler en navigateur.

## À faire valider
- Fonction de rétractation en ligne (ordonnance n° 2026-2 et décret n° 2026-3 du 5 janvier 2026, applicable depuis le 19/06/2026) : absente. Voir https://www.economie.gouv.fr/particuliers/vente-distance-droit-retractation
- Rétractation sur le service numérique, demande expresse d'exécution immédiate, produit personnalisé (ne pas supposer d'exclusion).
- Garanties (biens et services numériques), médiation, facturation.
- REP textile et emballages, étiquetage textile, accessibilité (directive européenne, selon la taille de l'entreprise), mineurs et contenus publiés.
- Droits sur le modèle 3D, les images, les polices et le logo : non vérifiables automatiquement.
