/**
 * Server secrets read at runtime. Vercel integrations set DATABASE_URL and BLOB_READ_WRITE_TOKEN
 * without the NUXT_ prefix, so fall back to them instead of baking values in at build time.
 */
export function databaseUrl(): string {
  return useRuntimeConfig().databaseUrl || process.env.DATABASE_URL || ''
}

export function blobToken(): string {
  return useRuntimeConfig().blobToken || process.env.BLOB_READ_WRITE_TOKEN || ''
}
