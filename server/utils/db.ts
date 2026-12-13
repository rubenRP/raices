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
    return createLocalDb('.data/pglite')
  }
  throw createError({ statusCode: 500, statusMessage: 'Falta DATABASE_URL en la configuración del servidor.' })
}

/** Embedded Postgres for local development and tests. `dataDir` undefined keeps it in memory. */
export async function createLocalDb(dataDir?: string): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite')
  const { drizzle } = await import('drizzle-orm/pglite')
  const { migrate } = await import('drizzle-orm/pglite/migrator')
  if (dataDir) {
    const { mkdir } = await import('node:fs/promises')
    await mkdir(dataDir, { recursive: true })
  }
  const client = new PGlite(dataDir)
  const db = drizzle(client, { schema })
  await migrate(db, { migrationsFolder: 'drizzle' })
  return db as unknown as Db
}
