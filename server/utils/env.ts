/**
 * Server secrets read at runtime. Vercel integrations set DATABASE_URL and the Blob variables
 * without the NUXT_ prefix, so fall back to them instead of baking values in at build time.
 */
export function databaseUrl(): string {
  return useRuntimeConfig().databaseUrl || process.env.DATABASE_URL || ''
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
