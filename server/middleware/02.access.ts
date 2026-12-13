import { clerkClient } from '@clerk/nuxt/server'
import { isAllowed, parseAllowlist } from '#shared/utils/access'

const CACHE_MS = 10 * 60 * 1000
const decisions = new Map<string, { allowed: boolean, expires: number }>()

/**
 * Every /api route requires a Clerk session whose user has an email on NUXT_ALLOWED_EMAILS.
 * Pages are a client-side SPA; the data behind them is only reachable through these routes.
 */
export default defineEventHandler(async (event) => {
  if (!event.path.startsWith('/api/')) return

  const config = useRuntimeConfig(event)
  if (import.meta.dev && config.devAuthBypass) {
    event.context.userId = 'dev'
    return
  }

  const { userId } = event.context.auth()
  if (!userId) {
    throw createError({ statusCode: 401, statusMessage: 'Inicia sesión para continuar.' })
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
    throw createError({ statusCode: 403, statusMessage: 'Esta cuenta no tiene acceso a Raíces.' })
  }
  event.context.userId = userId
})
