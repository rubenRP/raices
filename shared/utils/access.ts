/** Parses a comma/space/semicolon separated email allowlist into lowercase emails. */
export function parseAllowlist(value: string | null | undefined): string[] {
  return (value ?? '')
    .split(/[\s,;]+/)
    .map(email => email.trim().toLowerCase())
    .filter(Boolean)
}

/**
 * True when any of the user's verified emails is on the allowlist.
 * An empty allowlist allows nobody: the Clerk instance is shared with other apps, so failing open
 * would let any account on that instance in.
 */
export function isAllowed(userEmails: string[], allowlist: string[]): boolean {
  if (allowlist.length === 0) return false
  const allowed = new Set(allowlist)
  return userEmails.some(email => allowed.has(email.trim().toLowerCase()))
}

/** Token of a share link: 128 random bits in hex (see `newShareToken`). */
const SHARED_ROUTE = /^\/api\/shared\/[0-9a-f]{32}(\/media\/[0-9a-f-]{36})?(\?|$)/

/** Signing in and out with the password, and asking whether the browser is. */
const SESSION_ROUTE = /^\/api\/session(\?|$)/

/**
 * The only API requests answered without a session: reading what a share link shows, and its files,
 * and signing in. The whole path is matched, so no other route can be reached by spelling it oddly.
 */
export function isPublicApiRequest(method: string, path: string): boolean {
  if (SESSION_ROUTE.test(path)) return ['GET', 'POST', 'DELETE'].includes(method)
  return method === 'GET' && SHARED_ROUTE.test(path)
}

/** Web Crypto, so that it also runs in the browser, for the demo. */
export function newShareToken(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('')
}
