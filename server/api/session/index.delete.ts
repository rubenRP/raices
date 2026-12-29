/** Signs out of the password sign-in. Public: whoever is out already may stay so. */
export default defineEventHandler(async (event) => {
  const settings = passwordSettings()
  if (settings) await closeSession(event, settings)
  return { signedIn: false }
})
