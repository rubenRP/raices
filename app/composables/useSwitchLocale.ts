import type { Locale } from '#shared/utils/locale'

/** Changes the interface language and reloads, so every text (dates, Clerk, cached data) follows. */
export function useSwitchLocale() {
  const { setLocale } = useI18n()
  return async (locale: Locale) => {
    await setLocale(locale)
    reloadNuxtApp({ force: true })
  }
}
