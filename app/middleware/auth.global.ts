const PUBLIC_PATHS = ['/login', '/sin-acceso']

/** Sends signed-out users to /login. The real gate is on /api (server/middleware/02.access.ts). */
export default defineNuxtRouteMiddleware(async (to) => {
  if (PUBLIC_PATHS.includes(to.path)) return
  if (import.meta.dev && useRuntimeConfig().public.devAuthBypass) return

  const { isLoaded, isSignedIn } = useAuth()
  if (!isLoaded.value) {
    await new Promise<void>((resolve) => {
      const stop = watch(isLoaded, (loaded) => {
        if (!loaded) return
        stop()
        resolve()
      }, { immediate: true })
    })
  }
  if (!isSignedIn.value) return navigateTo('/login')
})
