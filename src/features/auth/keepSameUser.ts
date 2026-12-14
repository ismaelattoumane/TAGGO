import type { AuthUser } from './authTypes'

/**
 * Supabase Auth émet un évènement (`SIGNED_IN` / `TOKEN_REFRESHED`) à chaque retour
 * sur l'onglet. Chaque évènement apporte un NOUVEL objet utilisateur, même si rien
 * n'a changé. Comme les pages dépendent de `user` dans leurs effets, elles
 * rechargeaient leurs données et écrasaient ce que la personne était en train de
 * saisir (formulaire de configuration d'un TAGGO vidé en changeant d'onglet), et
 * le profil était relu à chaque retour.
 *
 * Cette fonction conserve l'objet précédent tant que son contenu est identique.
 */
export function keepSameUser(next: AuthUser | null) {
  return (previous: AuthUser | null): AuthUser | null => {
    if (previous === next) return previous
    if (!previous || !next) return next
    return JSON.stringify(previous) === JSON.stringify(next) ? previous : next
  }
}
