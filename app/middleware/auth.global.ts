/**
 * Sends signed-out users to /login, unless they open a share link, and signed-in ones away from it.
 * The real gate is on /api (server/middleware/02.access.ts).
 */
export default defineNuxtRouteMiddleware(async (to) => {
  if (to.path === '/no-access' || to.path.startsWith('/share/')) return
  const mode = useSignInMode()
  // Clerk's own form knows when the user is in, and shows while Clerk loads.
  if (mode === 'clerk' && to.path === '/login') return

  const signedIn = mode === 'none' || await (mode === 'clerk' ? isSignedInWithClerk() : isSignedInWithPassword())
  if (to.path === '/login') return signedIn ? navigateTo('/') : undefined
  if (!signedIn) return navigateTo('/login')
})

async function isSignedInWithClerk(): Promise<boolean> {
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
  return Boolean(isSignedIn.value)
}

async function isSignedInWithPassword(): Promise<boolean> {
  const session = usePasswordSession()
  session.value ??= await $fetch('/api/session').then(({ signedIn }) => signedIn, () => null)
  return session.value === true
}
