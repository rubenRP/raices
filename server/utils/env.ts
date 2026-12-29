import { MIN_PASSWORD_LENGTH, MIN_SECRET_LENGTH, type PasswordSettings } from './session'

/**
 * Server secrets read at runtime. Vercel integrations set DATABASE_URL and the Blob variables
 * without the NUXT_ prefix, so fall back to them instead of baking values in at build time.
 */
export function databaseUrl(): string {
  return useRuntimeConfig().databaseUrl || process.env.DATABASE_URL || ''
}

/**
 * How people sign in: with Clerk when its publishable key is set, otherwise with the password in
 * NUXT_PASSWORD. The browser goes by the same key (useSignInMode()).
 */
export function signInMode(): 'clerk' | 'password' {
  return useRuntimeConfig().public.clerk.publishableKey ? 'clerk' : 'password'
}

/**
 * The password to sign in without Clerk, and the secret that seals the sessions. Null, so nobody
 * gets in, unless both are long enough. Read as they are: Nuxt would turn a password of digits
 * into a number.
 */
export function passwordSettings(): PasswordSettings | null {
  const password = process.env.NUXT_PASSWORD ?? ''
  const secret = process.env.NUXT_SESSION_SECRET ?? ''
  if (password.length < MIN_PASSWORD_LENGTH || secret.length < MIN_SECRET_LENGTH) return null
  return { password, secret }
}

/** Folder where a server of your own keeps the uploaded files (NUXT_UPLOADS_DIR), instead of a Blob store. */
export function uploadsDir(): string {
  return useRuntimeConfig().uploadsDir || ''
}

/** Read-write token of a Blob store connected the classic way. */
export function blobToken(): string {
  return useRuntimeConfig().blobToken || process.env.BLOB_READ_WRITE_TOKEN || ''
}

/**
 * Store id of a Blob store connected with OIDC: newer Vercel stores set only BLOB_STORE_ID and the
 * SDK authenticates with the function's VERCEL_OIDC_TOKEN.
 */
export function blobStoreId(): string {
  return process.env.BLOB_STORE_ID || ''
}

/**
 * Credentials for @vercel/blob calls. Without a read-write token the SDK falls back to OIDC with
 * BLOB_STORE_ID, so pass no token rather than an empty one.
 */
export function blobAuth(): { token?: string } {
  const token = blobToken()
  return token ? { token } : {}
}
