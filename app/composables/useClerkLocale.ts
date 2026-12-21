import { enUS, esES } from '@clerk/localizations'

/** Shows Clerk's own screens (sign-in, user menu) in the interface language, once Clerk has loaded. */
export function useClerkLocale() {
  const { isLoaded } = useAuth()
  const clerk = useClerk()
  const { locale } = useI18n()
  watch([isLoaded, clerk], ([loaded]) => {
    if (!import.meta.client || !loaded || !window.Clerk) return
    updateClerkOptions({ localization: locale.value === 'es' ? esES : enUS })
  }, { immediate: true })
}
