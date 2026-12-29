import { isValidDestinationUrl, isValidEmail } from './validators.js'

/** Raisons précises d'un blocage : chaque message dit quoi corriger. */
export function emailProblem(value: string): string | null {
  const email = value.trim()
  if (!email) return 'Saisissez votre adresse email.'
  if (/\s/.test(email)) return 'L’adresse email ne doit pas contenir d’espace.'
  if (!email.includes('@')) return 'Il manque le « @ » dans l’adresse email.'
  if (!isValidEmail(email)) return 'Il manque la fin de l’adresse, par exemple « @exemple.fr ».'
  return null
}

export const PASSWORD_RULES = [
  { id: 'length', label: '8 caractères minimum', test: (value: string) => value.length >= 8 },
  { id: 'upper', label: 'une majuscule', test: (value: string) => /[A-Z]/.test(value) },
  { id: 'digit', label: 'un chiffre', test: (value: string) => /[0-9]/.test(value) },
]

export function passwordProblem(value: string): string | null {
  const missing = PASSWORD_RULES.filter((rule) => !rule.test(value)).map((rule) => rule.label)
  return missing.length ? `Il manque : ${missing.join(', ')}.` : null
}

export function linkProblem(value: string): string | null {
  const link = value.trim()
  if (!link) return 'Saisissez un lien.'
  if (!/^https?:\/\//i.test(link)) return 'Le lien doit commencer par « https:// ».'
  if (!isValidDestinationUrl(link)) return 'Ce lien n’est pas une adresse web complète.'
  return null
}
