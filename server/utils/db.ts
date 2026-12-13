import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import * as schema from '../db/schema'

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>

let dbPromise: Promise<Db> | null = null

/**
 * Returns the database. In production this is Neon over HTTP (`DATABASE_URL`). In local development
 * without `DATABASE_URL` it is an embedded PGlite database under `.data/pglite`, migrated on first use.
 */
export function useDb(): Promise<Db> {
  dbPromise ??= createDb().catch((error) => {
    dbPromise = null
    throw error
  })
  return dbPromise
}

async function createDb(): Promise<Db> {
  const url = databaseUrl()
  if (url) {
    const { neon } = await import('@neondatabase/serverless')
    const { drizzle } = await import('drizzle-orm/neon-http')
    return drizzle(neon(url), { schema }) as unknown as Db
  }
  if (import.meta.dev) {
    // Dead code in production builds, so PGlite is never bundled there.
    const { createLocalDb } = await import('../db/local')
    return createLocalDb('.data/pglite')
  }
  throw createError({ statusCode: 500, statusMessage: 'Falta DATABASE_URL en la configuración del servidor.' })
}
