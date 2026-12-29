import { beforeEach, describe, expect, it } from 'vitest'
import { signInAttempts } from '../db/schema'
import { createLocalDb } from '../db/local'
import type { Db } from '../utils/db'
import { attemptSignIn, MAX_ATTEMPTS, MAX_ATTEMPTS_OVERALL } from './sign-in'

const NOW = new Date('2026-06-01T12:00:00Z')
const minutesLater = (n: number) => new Date(NOW.getTime() + n * 60_000)

let db: Db
beforeEach(async () => {
  db ??= await createLocalDb()
  await db.delete(signInAttempts)
})

const wrong = (address = 'a', now = NOW) => attemptSignIn(db, address, false, now)
const right = (address = 'a', now = NOW) => attemptSignIn(db, address, true, now)
const pending = async () => (await db.select().from(signInAttempts)).length

const WRONG = { statusCode: 401, data: { code: 'wrongPassword' } }
const TOO_MANY = { statusCode: 429, data: { code: 'tooManyAttempts' } }

describe('attemptSignIn', () => {
  it('lets the right password in and forgets the mistakes before it', async () => {
    await expect(wrong()).rejects.toMatchObject(WRONG)
    await right()
    expect(await pending()).toBe(0)
  })

  it('stops an address after too many mistakes, even with the right password', async () => {
    for (let i = 0; i < MAX_ATTEMPTS; i++) await expect(wrong()).rejects.toMatchObject(WRONG)
    await expect(wrong()).rejects.toMatchObject(TOO_MANY)
    await expect(right()).rejects.toMatchObject(TOO_MANY)
  })

  it('still lets the owner in from elsewhere, however much the stranger insists', async () => {
    for (let i = 0; i < MAX_ATTEMPTS_OVERALL + 5; i++) await wrong().catch(() => {})
    expect(await pending()).toBe(MAX_ATTEMPTS)
    await right('b')
  })

  it('forgets after a while, also if they kept trying', async () => {
    for (let i = 0; i <= MAX_ATTEMPTS; i++) await wrong().catch(() => {})
    await expect(right('a', minutesLater(14))).rejects.toMatchObject(TOO_MANY)
    await right('a', minutesLater(15))
  })

  it('has a limit for all the addresses together', async () => {
    await db.insert(signInAttempts).values(Array.from({ length: MAX_ATTEMPTS_OVERALL }, (_, i) => ({ address: `x${i}`, createdAt: NOW })))
    await expect(right('new')).rejects.toMatchObject(TOO_MANY)
  })

  it('counts the attempts sent at the same time', async () => {
    const results = await Promise.allSettled(Array.from({ length: 30 }, () => wrong()))
    const codes = results.map(r => (r as PromiseRejectedResult).reason.data.code)
    expect(codes.filter(code => code === 'wrongPassword').length).toBeLessThanOrEqual(MAX_ATTEMPTS)
  })
})
