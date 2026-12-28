/**
 * True for databases that only the Neon driver should talk to. That driver goes over HTTP, which
 * suits serverless functions but which no other Postgres answers. Vercel's old Postgres stores are
 * Neon databases under another domain.
 */
export function isNeonUrl(url: string): boolean {
  try {
    return /\.(neon\.tech|vercel-storage\.com)$/.test(new URL(url).hostname)
  } catch {
    return false
  }
}
