/** Says in the log that nobody can sign in yet, instead of leaving it for the first visit. */
export default defineNitroPlugin(() => {
  if (import.meta.dev || signInMode() === 'clerk' || passwordSettings()) return
  console.error(`Nobody can sign in: set NUXT_PASSWORD (at least ${MIN_PASSWORD_LENGTH} characters) and NUXT_SESSION_SECRET (at least ${MIN_SECRET_LENGTH}), or the keys of Clerk.`)
})
