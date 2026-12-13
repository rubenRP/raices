import { esES } from '@clerk/localizations'

/** Shows Clerk's own screens (sign-in, user menu) in Spanish, once Clerk has loaded. */
export function useClerkSpanish() {
  const { isLoaded } = useAuth()
  const clerk = useClerk()
  watch([isLoaded, clerk], ([loaded]) => {
    if (!import.meta.client || !loaded || !window.Clerk) return
    updateClerkOptions({ localization: esES })
  }, { immediate: true })
}
