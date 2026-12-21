/**
 * Interface languages. Spanish is the original; English is a full translation.
 *
 * The shared text helpers (dates, life spans, kinship terms…) take an optional locale. On the client
 * they default to the display locale that app/plugins/locale.ts sets once at startup; switching
 * language reloads the app, so that value never changes while the app runs. Server code handles
 * requests in different languages at once, so it always passes the request's locale explicitly
 * (server/utils/locale.ts).
 */
export const LOCALES = ['es', 'en'] as const
export type Locale = (typeof LOCALES)[number]

export const LOCALE_NAMES: Record<Locale, string> = { es: 'Español', en: 'English' }

/** Used when the browser asks for neither language. */
export const FALLBACK_LOCALE: Locale = 'en'

/** Cookie that keeps the chosen language. The server reads it too, so downloads match the interface. */
export const LOCALE_COOKIE = 'raices_locale'

export function isLocale(value: unknown): value is Locale {
  return LOCALES.includes(value as Locale)
}

/** "en-GB" → "en", "es" → "es", anything else → null. */
export function toLocale(tag: string | null | undefined): Locale | null {
  const base = tag?.trim().toLowerCase().split(/[-_]/)[0]
  return LOCALES.find(locale => locale === base) ?? null
}

/** The supported language an Accept-Language header prefers most, or null. */
export function localeFromAcceptLanguage(header: string | null | undefined): Locale | null {
  const ranked = (header ?? '').split(',')
    .map((part, order) => {
      const [tag, ...params] = part.trim().split(';')
      const q = params.map(p => p.trim()).find(p => p.startsWith('q='))
      return { locale: toLocale(tag), weight: q ? Number(q.slice(2)) : 1, order }
    })
    .filter(entry => entry.locale && entry.weight > 0)
    .sort((a, b) => b.weight - a.weight || a.order - b.order)
  return ranked[0]?.locale ?? null
}

let displayLocale: Locale = 'es'

/** Language of the running interface (client). Server code must not rely on it. */
export function getDisplayLocale(): Locale {
  return displayLocale
}

export function setDisplayLocale(locale: Locale): void {
  displayLocale = locale
}
