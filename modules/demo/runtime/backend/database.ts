import { PGlite } from '@electric-sql/pglite'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import { getDisplayLocale } from '#shared/utils/locale'
import * as schema from '~~/server/db/schema'
import { importGedcom } from '~~/server/services/gedcom'
import { updateSettings } from '~~/server/services/places'
import type { Db } from '~~/server/utils/db'
import pgData from 'virtual:demo-pgdata'
import family from '../../../../examples/varela-family.ged?raw'

const migrations = import.meta.glob<string>('../../../../drizzle/*.sql', { query: '?raw', import: 'default', eager: true })

/** Given name of the root person of the demo, the one with the most ancestors. */
const ROOT = 'Marta'

let promise: Promise<Db> | null = null

/** The database of this page load: in memory, with the example family. Reloading starts over. */
export function demoDb(): Promise<Db> {
  return promise ??= createDemoDb()
}

async function createDemoDb(): Promise<Db> {
  const client = await PGlite.create({ fsBundle: pgData ? await gunzipped(pgData) : undefined })
  for (const name of Object.keys(migrations).sort()) await client.exec(migrations[name]!)
  const db = drizzle(client, { schema }) as unknown as Db
  await seed(db)
  return db
}

async function gunzipped(url: string): Promise<Blob> {
  const response = await fetch(url)
  if (!response.ok || !response.body) throw new Error(`Could not load ${url}: ${response.status}`)
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).blob()
}

async function seed(db: Db) {
  // The same ids on every load, so that reloading a person's page finds them again.
  let count = 0
  const newId = () => `00000000-0000-4000-8000-${(++count).toString(16).padStart(12, '0')}`
  await importGedcom(db, new TextEncoder().encode(family), { dryRun: false, locale: getDisplayLocale(), newId })
  const [root] = await db.select({ id: schema.persons.id }).from(schema.persons)
    .where(eq(schema.persons.givenNames, ROOT))
  if (root) await updateSettings(db, { homePersonId: root.id })
}
