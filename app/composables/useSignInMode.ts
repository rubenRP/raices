/**
 * How people sign in to this copy: with Clerk when it has a publishable key, like signInMode() on
 * the server, else with the server's password. `none` in the demo and with the development bypass.
 */
export function useSignInMode(): 'clerk' | 'password' | 'none' {
  const config = useRuntimeConfig().public
  if (config.demo || (import.meta.dev && config.devAuthBypass)) return 'none'
  return config.clerk?.publishableKey ? 'clerk' : 'password'
}

/** Whether this browser is signed in with the password. Null until the server has been asked. */
export function usePasswordSession() {
  return useState<boolean | null>('password-session', () => null)
}

/** Call it during setup; the returned function signs out and goes to /login. */
export function useSignOut() {
  const clerk = useSignInMode() === 'clerk' ? useClerk() : null
  return async () => {
    if (clerk) return clerk.value?.signOut({ redirectUrl: '/login' })
    await $fetch('/api/session', { method: 'DELETE' })
    // Loads the page again, so that nothing of the tree stays in memory.
    reloadNuxtApp({ path: '/login', force: true })
  }
}
