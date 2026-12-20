/**
 * GEDCOM export and import against the database. The format work lives in read.ts and write.ts.
 */
import { inArray } from 'drizzle-orm'
import type { PgTable } from 'drizzle-orm/pg-core'
import { createError } from 'h3'
import type { GedcomImportSummary } from '../../../shared/types/api'
import { isSamePlace } from '../../../shared/utils/places'
import {
  citations,
  eventParticipants,
  events,
  families,
  familyChildren,
  media,
  mediaLinks,
  personNames,
  persons,
  places,
  repositories,
  researchTasks,
  sources
} from '../../db/schema'
import type { Db } from '../../utils/db'
import { decodeGedcom } from './lines'
import { readGedcom, type ImportPlan, type MediaTarget } from './read'
import { writeGedcom, type GedcomExportOptions } from './write'

export async function exportGedcom(db: Db, options: GedcomExportOptions): Promise<string> {
  const [
    personRows, nameRows, placeRows, familyRows, childRows, eventRows, participantRows,
    repositoryRows, sourceRows, citationRows, mediaRows, linkRows, taskRows
  ] = await Promise.all([
    db.select().from(persons),
    db.select().from(personNames),
    db.select().from(places),
    db.select().from(families),
    db.select().from(familyChildren),
    db.select().from(events),
    db.select().from(eventParticipants),
    db.select().from(repositories),
    db.select().from(sources),
    db.select().from(citations),
    db.select().from(media),
    db.select().from(mediaLinks),
    db.select().from(researchTasks)
  ])
  return writeGedcom({
    persons: personRows,
    personNames: nameRows,
    places: placeRows,
    families: familyRows,
    familyChildren: childRows,
    events: eventRows,
    eventParticipants: participantRows,
    repositories: repositoryRows,
    sources: sourceRows,
    citations: citationRows,
    media: mediaRows,
    mediaLinks: linkRows,
    researchTasks: taskRows
  }, options)
}

const CHUNK = 500

async function insertAll(db: Db, table: PgTable, rows: object[]) {
  for (let i = 0; i < rows.length; i += CHUNK) {
    await db.insert(table).values(rows.slice(i, i + CHUNK) as never)
  }
}

async function deleteAll(db: Db, table: PgTable & { id: Parameters<typeof inArray>[0] }, ids: string[]) {
  for (let i = 0; i < ids.length; i += CHUNK) {
    await db.delete(table).where(inArray(table.id, ids.slice(i, i + CHUNK)))
  }
}

/** Same file in Raíces: the exported path itself ("media/<sha256>.jpg") or a file with that name. */
function fileKey(file: string): string {
  return file.replace(/\\/g, '/').split('/').pop()!.toLowerCase()
}

/** Matches the file's places with the saved ones and its media references with stored files. */
async function resolve(db: Db, plan: ImportPlan) {
  const existingPlaces = await db.select().from(places)
  const placeIds = new Map<string, string>()
  const newPlaces: Array<typeof places.$inferInsert & { id: string }> = []
  let reusedPlaces = 0
  for (const draft of plan.places) {
    const existing = existingPlaces.find(p => isSamePlace(p, draft))
    if (existing) {
      placeIds.set(draft.key, existing.id)
      reusedPlaces++
      continue
    }
    const created = newPlaces.find(p => isSamePlace(p, draft))
    if (created) {
      placeIds.set(draft.key, created.id)
      continue
    }
    const id = crypto.randomUUID()
    newPlaces.push({ id, name: draft.name, municipality: draft.municipality, province: draft.province, country: draft.country, latitude: draft.latitude, longitude: draft.longitude })
    placeIds.set(draft.key, id)
  }

  const mediaByFile = new Map((await db.select({ id: media.id, pathname: media.pathname }).from(media)).map(m => [fileKey(m.pathname), m.id]))
  const links: Array<{ id: string, mediaId: string } & MediaTarget> = []
  const seenLinks = new Set<string>()
  let skippedFiles = 0
  for (const ref of plan.mediaRefs) {
    const mediaId = mediaByFile.get(fileKey(ref.file))
    if (!mediaId) {
      skippedFiles++
      continue
    }
    const key = `${mediaId}:${JSON.stringify(ref.target)}`
    if (seenLinks.has(key)) continue
    seenLinks.add(key)
    links.push({ id: crypto.randomUUID(), mediaId, ...ref.target })
  }

  const eventRows = plan.events.map(({ placeKey, ...event }) => ({ ...event, placeId: placeKey ? placeIds.get(placeKey) ?? null : null }))
  return { newPlaces, reusedPlaces, links, skippedFiles, eventRows }
}

/**
 * Adds everything in a GEDCOM file to the tree as new records. Places already saved are reused;
 * people, families and sources are not merged with existing ones. With `dryRun` nothing is
 * written and the summary says what would be added.
 *
 * The Neon HTTP driver has no transactions, so a failed import deletes what it had written.
 */
export async function importGedcom(db: Db, bytes: Uint8Array, options: { dryRun: boolean }): Promise<GedcomImportSummary> {
  const plan = readGedcom(decodeGedcom(bytes))
  if (!plan.persons.length) {
    throw createError({ statusCode: 400, statusMessage: 'El archivo no tiene personas que importar.' })
  }
  const { newPlaces, reusedPlaces, links, skippedFiles, eventRows } = await resolve(db, plan)

  const warnings = [...plan.warnings]
  if (skippedFiles) {
    warnings.push(`${skippedFiles === 1 ? 'Un archivo' : `${skippedFiles} archivos`} de fotos o documentos no se ${skippedFiles === 1 ? 'ha' : 'han'} importado: GEDCOM solo trae su nombre. Súbelos desde la ficha de cada persona.`)
  }
  const summary: GedcomImportSummary = {
    persons: plan.persons.length,
    living: plan.persons.filter(p => p.living).length,
    families: plan.families.length,
    events: plan.events.length,
    sources: plan.sources.length,
    repositories: plan.repositories.length,
    citations: plan.citations.length,
    newPlaces: newPlaces.length,
    reusedPlaces,
    tasks: plan.researchTasks.length,
    mediaLinks: links.length,
    warnings
  }
  if (options.dryRun) return summary

  try {
    await insertAll(db, places, newPlaces)
    await insertAll(db, repositories, plan.repositories)
    await insertAll(db, sources, plan.sources)
    await insertAll(db, persons, plan.persons)
    await insertAll(db, personNames, plan.personNames)
    await insertAll(db, families, plan.families)
    await insertAll(db, familyChildren, plan.familyChildren)
    await insertAll(db, events, eventRows)
    await insertAll(db, eventParticipants, plan.eventParticipants)
    await insertAll(db, citations, plan.citations)
    await insertAll(db, mediaLinks, links)
    await insertAll(db, researchTasks, plan.researchTasks)
  } catch (error) {
    console.error('GEDCOM import failed', error)
    try {
      // Deleting people, families, events and sources cascades to names, links, participants and
      // citations; tasks only lose their person, so they go first.
      await deleteAll(db, researchTasks, plan.researchTasks.map(t => t.id))
      await deleteAll(db, events, eventRows.map(e => e.id))
      await deleteAll(db, families, plan.families.map(f => f.id))
      await deleteAll(db, persons, plan.persons.map(p => p.id))
      await deleteAll(db, sources, plan.sources.map(s => s.id))
      await deleteAll(db, repositories, plan.repositories.map(r => r.id))
      await deleteAll(db, places, newPlaces.map(p => p.id))
    } catch (cleanupError) {
      console.error('GEDCOM import cleanup failed', cleanupError)
      throw createError({ statusCode: 500, statusMessage: 'La importación ha fallado a medias y puede haber dejado datos sueltos. Revisa las últimas personas añadidas.' })
    }
    throw createError({ statusCode: 500, statusMessage: 'No se ha podido importar el archivo. No se ha guardado nada.' })
  }
  return summary
}
