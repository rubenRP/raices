import { asc, count, countDistinct, eq, isNotNull, min, ne, sql } from 'drizzle-orm'
import type { z } from 'zod'
import type { AppSettings, Place, PlaceWithCounts, Stats } from '../../shared/types/api'
import type { Locale } from '../../shared/utils/locale'
import { isSamePlace, resolveDefaultCountry } from '../../shared/utils/places'
import type { placeImportSchema, placeInputSchema, placePatchSchema } from '../../shared/utils/schemas'
import { events, families, media, persons, places, researchTasks, settings, sources } from '../db/schema'
import type { Db } from '../utils/db'
import { appError } from '../utils/errors'
import { recentPersons } from './people'

function toPlace(p: typeof places.$inferSelect): Place {
  return { ...p, createdAt: p.createdAt.toISOString(), updatedAt: p.updatedAt.toISOString() }
}

export async function listPlaces(db: Db): Promise<PlaceWithCounts[]> {
  const [rows, counts] = await Promise.all([
    db.select().from(places).orderBy(asc(places.name)),
    db.select({ placeId: events.placeId, n: count() }).from(events).where(isNotNull(events.placeId)).groupBy(events.placeId)
  ])
  const countBy = new Map(counts.map(c => [c.placeId, Number(c.n)]))
  return rows.map(p => ({ ...toPlace(p), eventCount: countBy.get(p.id) ?? 0 }))
}

export async function getPlace(db: Db, id: string): Promise<Place> {
  const [row] = await db.select().from(places).where(eq(places.id, id))
  if (!row) throw appError(404, 'placeNotFound')
  return toPlace(row)
}

export async function createPlace(db: Db, input: z.output<typeof placeInputSchema>): Promise<Place> {
  const [row] = await db.insert(places).values(input).returning()
  return toPlace(row!)
}

export async function updatePlace(db: Db, id: string, input: z.output<typeof placePatchSchema>): Promise<Place> {
  const [row] = await db.update(places).set(input).where(eq(places.id, id)).returning()
  if (!row) throw appError(404, 'placeNotFound')
  return toPlace(row)
}

export async function deletePlace(db: Db, id: string): Promise<void> {
  await db.delete(places).where(eq(places.id, id))
}

type Coordinates = { latitude: number, longitude: number }

/**
 * Saves a geocoder suggestion as a place, or returns the place already saved under that name
 * (see `isSamePlace`), filling in whatever it lacked: municipality, province, coordinates.
 * `resolve` looks up coordinates for suggestions that came without them.
 */
export async function importPlace(
  db: Db,
  input: z.output<typeof placeImportSchema>,
  locale: Locale,
  resolve: (ref: string) => Promise<Coordinates | null>
): Promise<Place> {
  let coords: Coordinates | null = input.latitude !== null && input.longitude !== null
    ? { latitude: input.latitude, longitude: input.longitude }
    : null
  const defaultCountry = await getDefaultCountry(db, locale)
  const existing = (await db.select().from(places)).find(p => isSamePlace(p, input, defaultCountry))

  if (existing) {
    const patch: Partial<typeof places.$inferInsert> = {}
    if (!existing.municipality && input.municipality) patch.municipality = input.municipality
    if (!existing.province && input.province) patch.province = input.province
    if (existing.latitude === null || existing.longitude === null) {
      coords ??= await resolve(input.ref)
      if (coords) Object.assign(patch, coords)
    }
    if (!Object.keys(patch).length) return toPlace(existing)
    const [row] = await db.update(places).set(patch).where(eq(places.id, existing.id)).returning()
    return toPlace(row!)
  }

  coords ??= await resolve(input.ref)
  const [row] = await db.insert(places).values({
    name: input.name,
    municipality: input.municipality ?? null,
    province: input.province ?? null,
    country: input.country,
    latitude: coords?.latitude ?? null,
    longitude: coords?.longitude ?? null
  }).returning()
  return toPlace(row!)
}

/* ------------------------------ settings/stats ----------------------------- */

export async function getSettings(db: Db): Promise<AppSettings> {
  const rows = await db.select().from(settings)
  const map = new Map(rows.map(r => [r.key, r.value]))
  const text = (key: keyof AppSettings) => {
    const value = map.get(key)
    return typeof value === 'string' ? value : null
  }
  return { homePersonId: text('homePersonId'), defaultCountry: text('defaultCountry') }
}

/** Country of places entered without one, for requests in `locale`. */
export async function getDefaultCountry(db: Db, locale: Locale): Promise<string> {
  return resolveDefaultCountry((await getSettings(db)).defaultCountry, locale)
}

/** Saves the settings given; null clears one (the key/value table holds no nulls). */
export async function updateSettings(db: Db, input: Partial<AppSettings>): Promise<AppSettings> {
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) continue
    if (value === null) {
      await db.delete(settings).where(eq(settings.key, key))
      continue
    }
    await db.insert(settings).values({ key, value: value as never })
      .onConflictDoUpdate({ target: settings.key, set: { value: value as never, updatedAt: new Date() } })
  }
  return getSettings(db)
}

export async function getStats(db: Db): Promise<Stats> {
  const [[p], [f], [e], [s], [m], [t], surnameRows, [earliest], recent] = await Promise.all([
    db.select({ n: count() }).from(persons),
    db.select({ n: count() }).from(families),
    db.select({ n: count() }).from(events),
    db.select({ n: count() }).from(sources),
    db.select({ n: count() }).from(media),
    db.select({ n: count() }).from(researchTasks).where(sql`${researchTasks.status} in ('todo', 'in_progress', 'waiting')`),
    db.select({ surname: persons.surname1, count: countDistinct(persons.id) })
      .from(persons)
      .where(ne(persons.surname1, ''))
      .groupBy(persons.surname1)
      .orderBy(sql`2 desc`, asc(persons.surname1))
      .limit(12),
    db.select({ sort: min(events.dateSort) }).from(events),
    recentPersons(db)
  ])
  return {
    persons: Number(p?.n ?? 0),
    families: Number(f?.n ?? 0),
    events: Number(e?.n ?? 0),
    sources: Number(s?.n ?? 0),
    media: Number(m?.n ?? 0),
    openTasks: Number(t?.n ?? 0),
    surnames: surnameRows.map(r => ({ surname: r.surname, count: Number(r.count) })),
    earliestYear: earliest?.sort ? Math.floor(earliest.sort / 10000) : null,
    recentPersons: recent
  }
}
