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
