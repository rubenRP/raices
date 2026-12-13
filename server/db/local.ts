import type { Db } from '../utils/db'
import * as schema from './schema'

/**
 * Embedded Postgres (PGlite) for local development and tests. `dataDir` undefined keeps it in
 * memory. Kept out of server/utils so production bundles never include it.
 */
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
