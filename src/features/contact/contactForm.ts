import { emailProblem } from '../../lib/fieldErrors.js'
import { sanitizeText } from '../../lib/validators.js'

const MAX_NAME_LENGTH = 80
const MAX_EMAIL_LENGTH = 160
const MAX_MESSAGE_LENGTH = 2000
const MAX_ORDER_REFERENCE_LENGTH = 64
const MAX_SUBJECT_LENGTH = 120

export type ContactFormValues = {
  name: string
  email: string
  subject: string
  orderReference: string
  message: string
}

export type ContactFormErrors = Partial<Record<keyof ContactFormValues, string>>

export const EMPTY_CONTACT_FORM: ContactFormValues = {
  name: '',
  email: '',
  subject: '',
  orderReference: '',
  message: '',
}

/** Validation partagée : dans le navigateur, puis de nouveau par `api/contact`. */
export function validateContactForm(values: ContactFormValues): ContactFormErrors {
  const errors: ContactFormErrors = {}

  if (!sanitizeText(values.name)) {
    errors.name = 'Indique ton prénom pour qu’on puisse te répondre.'
  } else if (values.name.trim().length > MAX_NAME_LENGTH) {
    errors.name = `Ce champ est limité à ${MAX_NAME_LENGTH} caractères.`
  }

  const email = emailProblem(values.email)
  if (email) errors.email = email
  else if (values.email.trim().length > MAX_EMAIL_LENGTH) {
    errors.email = `Ce champ est limité à ${MAX_EMAIL_LENGTH} caractères.`
  }

  if (!sanitizeText(values.subject)) {
    errors.subject = 'Indique le sujet de ton message.'
  } else if (values.subject.trim().length > MAX_SUBJECT_LENGTH) {
    errors.subject = `Ce champ est limité à ${MAX_SUBJECT_LENGTH} caractères.`
  }

  if (values.orderReference.trim().length > MAX_ORDER_REFERENCE_LENGTH) {
    errors.orderReference = `Ce champ est limité à ${MAX_ORDER_REFERENCE_LENGTH} caractères.`
  }

  if (!sanitizeText(values.message)) {
    errors.message = 'Écris ton message.'
  } else if (values.message.trim().length > MAX_MESSAGE_LENGTH) {
    errors.message = `Ce champ est limité à ${MAX_MESSAGE_LENGTH} caractères.`
  }

  return errors
}
