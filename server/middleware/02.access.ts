import { clerkClient } from '@clerk/nuxt/server'
import { isAllowed, isPublicApiRequest, parseAllowlist } from '#shared/utils/access'

const CACHE_MS = 10 * 60 * 1000
const decisions = new Map<string, { allowed: boolean, expires: number }>()

/**
 * Every /api route requires a session: with Clerk, of a user with an email on NUXT_ALLOWED_EMAILS;
 * without it, one opened with the password. The exceptions are what a share link shows
 * (/api/shared/:token), where the token in the link is the permission, and signing in and out.
 * Pages are a client-side SPA; the data behind them is only reachable through these routes.
 */
export default defineEventHandler(async (event) => {
  if (!event.path.startsWith('/api/') || isPublicApiRequest(event.method, event.path)) return

  const config = useRuntimeConfig(event)
  if (import.meta.dev && config.devAuthBypass) {
    event.context.userId = 'dev'
    return
  }

  if (signInMode() === 'password') {
    if (!await hasSession(event, passwordSettings())) throw appError(401, 'signInRequired')
    event.context.userId = 'owner'
    return
  }

  const { userId } = event.context.auth()
  if (!userId) {
    throw appError(401, 'signInRequired')
  }

  const cached = decisions.get(userId)
  let allowed = cached && cached.expires > Date.now() ? cached.allowed : undefined
  if (allowed === undefined) {
    // @clerk/nuxt bundles its own h3 types; the event is the same object at runtime.
    const user = await clerkClient(event as never).users.getUser(userId)
    const emails = user.emailAddresses
      .filter(address => address.verification?.status === 'verified')
      .map(address => address.emailAddress)
    allowed = isAllowed(emails, parseAllowlist(config.allowedEmails))
    decisions.set(userId, { allowed, expires: Date.now() + CACHE_MS })
  }

  if (!allowed) {
    throw appError(403, 'noAccess')
  }
  event.context.userId = userId
})
