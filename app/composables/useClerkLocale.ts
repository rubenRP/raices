/** Shows Clerk's own screens (sign-in, user menu) in the interface language, once Clerk has loaded. */
export function useClerkLocale() {
  if (useSignInMode() !== 'clerk') return
  const { isLoaded } = useAuth()
  const { locale } = useI18n()
  const clerk = useClerk()

  watch([isLoaded, clerk], async ([loaded]) => {
    if (!import.meta.client || !loaded || !window.Clerk) return
    const localization = locale.value === 'es'
      ? (await import('@clerk/localizations/es-ES')).esES
      : (await import('@clerk/localizations/en-US')).enUS
    updateClerkOptions({ localization })
  }, { immediate: true })
}
