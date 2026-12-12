import type { ContentDocument } from '../types.js'
import { legalNoticeDocument } from './notice.js'
import { legalPrivacyDocument } from './privacy.js'
import { legalTermsDocument } from './terms.js'
import { legalCookiesDocument } from './cookies.js'
import { shippingDocument } from './shipping.js'

export type { CookieCategory, CookieCategoryId } from './cookies.js'

export { legalNoticeDocument } from './notice.js'
export { legalPrivacyDocument } from './privacy.js'
export { legalTermsDocument } from './terms.js'
export { legalCookiesDocument, COOKIE_CATEGORIES, OPTIONAL_COOKIE_CATEGORIES, cookieCategoryById } from './cookies.js'
export { shippingDocument } from './shipping.js'

/** Index des documents publics par route, utilisé par les pages, le footer et les tests. */
export const LEGAL_DOCUMENTS_BY_PATH: Record<string, ContentDocument> = {
  '/legal/notice': legalNoticeDocument,
  '/legal/privacy': legalPrivacyDocument,
  '/legal/terms': legalTermsDocument,
  '/legal/cookies': legalCookiesDocument,
  '/shipping': shippingDocument,
}

/** Routes légales publiques indexables. */
export const LEGAL_DOCUMENT_PATHS = [
  '/legal/notice',
  '/legal/terms',
  '/legal/privacy',
  '/legal/cookies',
  '/shipping',
] as const