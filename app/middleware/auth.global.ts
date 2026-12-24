const PUBLIC_PATHS = ['/login', '/no-access']

/** Sends signed-out users to /login, unless they open a share link. The real gate is on /api (server/middleware/02.access.ts). */
export default defineNuxtRouteMiddleware(async (to) => {
  if (PUBLIC_PATHS.includes(to.path) || to.path.startsWith('/share/')) return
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
