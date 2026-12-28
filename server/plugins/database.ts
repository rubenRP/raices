import { isNeonUrl } from '../db/url'

/**
 * On a server of your own, connects and migrates at start rather than on the first visit, and stops
 * if it cannot: the log then says why, and Docker tries again.
 */
export default defineNitroPlugin(() => {
  const url = databaseUrl()
  if (import.meta.dev || !url || isNeonUrl(url)) return
  useDb().catch((error) => {
    console.error('The database is not ready:', error)
    process.exit(1)
  })
})
