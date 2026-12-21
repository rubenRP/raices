import type { H3Event } from 'h3'
import { getCookie, getRequestHeader } from 'h3'
import { FALLBACK_LOCALE, LOCALE_COOKIE, localeFromAcceptLanguage, toLocale, type Locale } from '../../shared/utils/locale'

/**
 * Language of a request: the one chosen in the app (cookie set by @nuxtjs/i18n, sent with every
 * request and download), else the browser's preference, else the fallback. Used for text the server
 * writes: labels in API answers, GEDCOM files and the notes an import creates.
 */
export function requestLocale(event: H3Event): Locale {
  return toLocale(getCookie(event, LOCALE_COOKIE))
    ?? localeFromAcceptLanguage(getRequestHeader(event, 'accept-language'))
    ?? FALLBACK_LOCALE
}
