import type { PgDatabase, PgQueryResultHKT, PgTransactionConfig } from 'drizzle-orm/pg-core'
import * as schema from '../db/schema'
import { isNeonUrl } from '../db/url'

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>
type Transaction = Parameters<Parameters<Db['transaction']>[0]>[0]

let dbPromise: Promise<Db> | null = null

/**
 * Returns the database in `DATABASE_URL`. Neon is reached over HTTP, except for transactions, which
 * need a WebSocket; any other Postgres, over ordinary connections. In local development without
 * `DATABASE_URL` it is an embedded PGlite database under `.data/pglite`. The last two are migrated
 * on first use.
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
  if (url && !isNeonUrl(url)) {
    const { createPostgresDb } = await import('../db/postgres')
    return createPostgresDb(url)
  }
  if (url) {
    const { neon } = await import('@neondatabase/serverless')
    const { drizzle } = await import('drizzle-orm/neon-http')
    const db = drizzle(neon(url), { schema }) as unknown as Db
    db.transaction = (run, config) => neonTransaction(url, run, config)
    return db
  }
  if (import.meta.dev) {
    // Dead code in production builds, so PGlite is never bundled there.
    const { createLocalDb } = await import('../db/local')
    return createLocalDb('.data/pglite')
  }
  throw appError(500, 'databaseUrlMissing')
}

/** Runs a transaction on a connection of its own: in a serverless function, none outlives its request. */
async function neonTransaction<T>(url: string, run: (tx: Transaction) => Promise<T>, config?: PgTransactionConfig): Promise<T> {
  const { Client } = await import('@neondatabase/serverless')
  const { drizzle } = await import('drizzle-orm/neon-serverless')
  const client = new Client({ connectionString: url, connectionTimeoutMillis: 10_000 })
  let lost = false
  // The query under way fails too. Without a listener, a lost connection would end the process.
  client.on('error', (error) => {
    lost = true
    console.error('Database connection lost', error)
  })
  // Only an open connection can be closed: on any other, end() never settles.
  await client.connect()
  try {
    const db = drizzle(client, { schema }) as unknown as Db
    return await db.transaction(run, config)
  } finally {
    if (!lost) await client.end()
  }
}
