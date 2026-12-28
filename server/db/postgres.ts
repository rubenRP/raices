import type { Db } from '../utils/db'
import * as schema from './schema'

/**
 * Any Postgres other than Neon, such as the container of compose.yaml. Its connections stay open in
 * a pool, which suits a server that stays up. The tables are brought up to date first, from the
 * `drizzle` folder beside the app: here no build step does it, unlike on Vercel.
 */
export async function createPostgresDb(url: string): Promise<Db> {
  const { default: pg } = await import('pg')
  const { drizzle } = await import('drizzle-orm/node-postgres')
  const { migrate } = await import('drizzle-orm/node-postgres/migrator')
  const pool = new pg.Pool({ connectionString: url, connectionTimeoutMillis: 10_000 })
  // An idle connection was lost, for instance because Postgres restarted. The pool opens another
  // when it needs it; without a listener, the error would end the process.
  pool.on('error', error => console.error('Database connection lost', error))
  try {
    const db = drizzle(pool, { schema })
    await migrate(db, { migrationsFolder: 'drizzle' })
    return db as unknown as Db
  } catch (error) {
    await pool.end()
    throw error
  }
}
