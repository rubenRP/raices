import { and, count, eq, gt, lte } from 'drizzle-orm'
import { signInAttempts } from '../db/schema'
import type { Db } from '../utils/db'
import { appError } from '../utils/errors'

const WINDOW_MINUTES = 15
/** Wrong passwords within the window, from one address and from all of them. */
export const MAX_ATTEMPTS = 10
export const MAX_ATTEMPTS_OVERALL = 100

/**
 * Checks a password, unless there have been too many wrong ones lately. They are counted in the
 * database because on Vercel nothing else outlives a request. The limit per address keeps a
 * stranger from locking the owner out; the overall one, from getting around it with many addresses.
 */
export async function attemptSignIn(db: Db, address: string, isRight: boolean, now = new Date()): Promise<void> {
  const since = new Date(now.getTime() - WINDOW_MINUTES * 60_000)
  await db.delete(signInAttempts).where(lte(signInAttempts.createdAt, since))

  // Written before counting, so that attempts sent at the same time see each other.
  const [attempt] = await db.insert(signInAttempts).values({ address, createdAt: now }).returning({ id: signInAttempts.id })
  const recent = gt(signInAttempts.createdAt, since)
  const own = eq(signInAttempts.address, address)
  const [fromAddress] = await db.select({ n: count() }).from(signInAttempts).where(and(recent, own))
  const [overall] = await db.select({ n: count() }).from(signInAttempts).where(recent)

  if (fromAddress!.n > MAX_ATTEMPTS || overall!.n > MAX_ATTEMPTS_OVERALL) {
    // Not counted: insisting must not use up the overall limit, nor make the wait longer.
    await db.delete(signInAttempts).where(eq(signInAttempts.id, attempt!.id))
    throw appError(429, 'tooManyAttempts', { minutes: WINDOW_MINUTES })
  }
  if (!isRight) throw appError(401, 'wrongPassword')
  await db.delete(signInAttempts).where(own)
}
