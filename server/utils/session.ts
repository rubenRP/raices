import { createHmac, timingSafeEqual } from 'node:crypto'
import type { H3Event, SessionConfig } from 'h3'
import { clearSession, getCookie, getRequestHeader, getRequestIP, getRequestProtocol, unsealSession, useSession } from 'h3'

/** Sessions of the password sign-in: a sealed cookie, so nothing is kept on the server. */
export interface PasswordSettings {
  password: string
  secret: string
}

export const MIN_PASSWORD_LENGTH = 12
export const MIN_SECRET_LENGTH = 32

const COOKIE = 'raices-session'
const MAX_AGE_SECONDS = 30 * 24 * 60 * 60

function hmac(key: string, text: string): Buffer {
  return createHmac('sha256', key).update(text).digest()
}

/** Compares in constant time, whatever the length of what was typed. */
export function isPassword(typed: string, { password, secret }: PasswordSettings): boolean {
  return timingSafeEqual(hmac(secret, typed), hmac(secret, password))
}

function sessionConfig(event: H3Event, { password, secret }: PasswordSettings): SessionConfig {
  return {
    name: COOKIE,
    // From both, so that changing either one closes every session.
    password: hmac(secret, password).toString('hex'),
    maxAge: MAX_AGE_SECONDS,
    sessionHeader: false,
    // Over plain HTTP, as on a home network, browsers would drop a cookie marked as secure.
    cookie: { sameSite: 'lax', secure: getRequestProtocol(event) === 'https' }
  }
}

export async function hasSession(event: H3Event, settings: PasswordSettings | null): Promise<boolean> {
  const cookie = getCookie(event, COOKIE)
  if (!settings || !cookie) return false
  // Not useSession(), which would answer with a new cookie when this one is not valid.
  const session = await unsealSession(event, sessionConfig(event, settings), cookie).catch(() => null)
  return session?.data?.signedIn === true
}

export async function openSession(event: H3Event, settings: PasswordSettings): Promise<void> {
  const session = await useSession(event, sessionConfig(event, settings))
  await session.update({ signedIn: true })
}

export async function closeSession(event: H3Event, settings: PasswordSettings): Promise<void> {
  await clearSession(event, sessionConfig(event, settings))
}

/**
 * Address a request comes from: the last one in X-Forwarded-For, which is what the proxy in front
 * wrote. The ones before it are whatever the client sent.
 */
export function clientAddress(event: H3Event): string {
  const forwarded = getRequestHeader(event, 'x-forwarded-for')?.split(',').at(-1)?.trim()
  return (forwarded || getRequestIP(event) || 'unknown').slice(0, 100)
}
