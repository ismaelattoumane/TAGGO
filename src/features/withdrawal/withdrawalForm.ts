import { emailProblem } from '../../lib/fieldErrors.js'
import { sanitizeText } from '../../lib/validators.js'

/** Mentions imposées par l'article D. 221-5 du Code de la consommation. */
export const WITHDRAWAL_LINK_LABEL = 'Renoncer au contrat ici'
export const WITHDRAWAL_CONFIRM_LABEL = 'Confirmer la rétractation'

export type WithdrawalValues = { fullName: string; email: string; orderReference: string; details: string }
export type WithdrawalErrors = Partial<Record<keyof WithdrawalValues, string>>

export const EMPTY_WITHDRAWAL: WithdrawalValues = { fullName: '', email: '', orderReference: '', details: '' }

/**
 * Validation partagée navigateur / serveur. Les liens sont refusés : l'accusé de
 * réception reprend ces champs et ne doit pas pouvoir relayer un message piégé.
 * Aucun motif n'est demandé : la rétractation n'a pas à être justifiée.
 */
export function validateWithdrawal(values: WithdrawalValues): WithdrawalErrors {
  const errors: WithdrawalErrors = {}
  const check = (field: keyof WithdrawalValues, max: number, missing: string | null) => {
    const value = values[field].trim()
    if (missing && !sanitizeText(value)) errors[field] = missing
    else if (value.length > max) errors[field] = `Ce champ est limité à ${max} caractères.`
    else if (/:\/\/|www\./i.test(value)) errors[field] = 'Les liens ne sont pas acceptés dans ce champ.'
  }
  check('fullName', 120, 'Indiquez votre nom et votre prénom.')
  check('orderReference', 80, 'Indiquez la référence ou la date de la commande concernée.')
  check('details', 500, null)
  const email = emailProblem(values.email) ?? (values.email.trim().length > 160 ? 'Adresse email trop longue.' : null)
  if (email) errors.email = email
  return errors
}
