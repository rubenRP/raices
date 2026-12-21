import { FALLBACK_LOCALE, isLocale, setDisplayLocale } from '#shared/utils/locale'

/**
 * Hands the interface language to the shared text helpers (dates, life spans, enum labels…) and to
 * <html lang>. Switching language reloads the app (useSwitchLocale), so this runs once per load.
 */
export default defineNuxtPlugin({
  name: 'raices:locale',
  dependsOn: ['i18n:plugin'],
  setup(nuxtApp) {
    const locale = nuxtApp.$i18n.locale.value
    setDisplayLocale(isLocale(locale) ? locale : FALLBACK_LOCALE)
    useHead({ htmlAttrs: { lang: locale } })
  }
})
