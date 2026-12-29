/** Starts Clerk, only where people sign in with it (modules/clerk.ts). */
export default defineNuxtPlugin(async (nuxtApp) => {
  if (useSignInMode() !== 'clerk') return
  const { default: clerk } = await import('#clerk-plugin')
  await nuxtApp.runWithContext(() => clerk(nuxtApp))
})
