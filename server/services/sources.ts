import { asc, count, desc, eq, inArray, or } from 'drizzle-orm'
import { createError } from 'h3'
import type { z } from 'zod'
import { EVENT_TYPE_LABELS } from '../../shared/constants/domain'
import type { CitationView, Repository, Source, SourceWithRepository } from '../../shared/types/api'
import { displayName } from '../../shared/utils/names'
import type {
  citationInputSchema,
  citationPatchSchema,
  repositoryInputSchema,
  repositoryPatchSchema,
  sourceInputSchema,
  sourcePatchSchema
} from '../../shared/utils/schemas'
import { citations, eventParticipants, events, families, persons, repositories, sources } from '../db/schema'
import type { Db } from '../utils/db'

function iso(d: Date): string {
  return d.toISOString()
}

/* ------------------------------ repositories ------------------------------ */

function toRepository(r: typeof repositories.$inferSelect): Repository {
  return { ...r, createdAt: iso(r.createdAt), updatedAt: iso(r.updatedAt) }
}

export async function listRepositories(db: Db): Promise<Repository[]> {
  return (await db.select().from(repositories).orderBy(asc(repositories.name))).map(toRepository)
}

export async function createRepository(db: Db, input: z.output<typeof repositoryInputSchema>): Promise<Repository> {
  const [row] = await db.insert(repositories).values(input).returning()
  return toRepository(row!)
}

export async function updateRepository(db: Db, id: string, input: z.output<typeof repositoryPatchSchema>): Promise<Repository> {
  const [row] = await db.update(repositories).set(input).where(eq(repositories.id, id)).returning()
  if (!row) throw createError({ statusCode: 404, statusMessage: 'El archivo no existe.' })
  return toRepository(row)
}

export async function deleteRepository(db: Db, id: string): Promise<void> {
  await db.delete(repositories).where(eq(repositories.id, id))
}

/* --------------------------------- sources -------------------------------- */

function toSource(s: typeof sources.$inferSelect): Source {
  return { ...s, createdAt: iso(s.createdAt), updatedAt: iso(s.updatedAt) }
}

export async function listSources(db: Db): Promise<SourceWithRepository[]> {
  const [rows, counts] = await Promise.all([
    db.select({ source: sources, repositoryName: repositories.name })
      .from(sources)
      .leftJoin(repositories, eq(repositories.id, sources.repositoryId))
      .orderBy(asc(sources.title)),
    db.select({ sourceId: citations.sourceId, n: count() }).from(citations).groupBy(citations.sourceId)
  ])
  const countBy = new Map(counts.map(c => [c.sourceId, Number(c.n)]))
  return rows.map(r => ({ ...toSource(r.source), repositoryName: r.repositoryName, citationCount: countBy.get(r.source.id) ?? 0 }))
}

export async function getSource(db: Db, id: string): Promise<SourceWithRepository> {
  const [row] = await db.select({ source: sources, repositoryName: repositories.name })
    .from(sources)
    .leftJoin(repositories, eq(repositories.id, sources.repositoryId))
    .where(eq(sources.id, id))
  if (!row) throw createError({ statusCode: 404, statusMessage: 'La fuente no existe.' })
  const [c] = await db.select({ n: count() }).from(citations).where(eq(citations.sourceId, id))
  return { ...toSource(row.source), repositoryName: row.repositoryName, citationCount: Number(c?.n ?? 0) }
}

export async function createSource(db: Db, input: z.output<typeof sourceInputSchema>): Promise<Source> {
  const [row] = await db.insert(sources).values(input).returning()
  return toSource(row!)
}

export async function updateSource(db: Db, id: string, input: z.output<typeof sourcePatchSchema>): Promise<Source> {
  const [row] = await db.update(sources).set(input).where(eq(sources.id, id)).returning()
  if (!row) throw createError({ statusCode: 404, statusMessage: 'La fuente no existe.' })
  return toSource(row)
}

export async function deleteSource(db: Db, id: string): Promise<void> {
  await db.delete(sources).where(eq(sources.id, id))
}

/* -------------------------------- citations ------------------------------- */

type CitationRow = typeof citations.$inferSelect

async function citationViews(db: Db, rows: Array<{ citation: CitationRow, sourceTitle: string, sourceKind: CitationView['sourceKind'] }>): Promise<CitationView[]> {
  if (rows.length === 0) return []
  const personIds = rows.map(r => r.citation.personId).filter((v): v is string => !!v)
  const eventIds = rows.map(r => r.citation.eventId).filter((v): v is string => !!v)
  const familyIds = rows.map(r => r.citation.familyId).filter((v): v is string => !!v)

  const [personRows, eventRows, familyRows] = await Promise.all([
    personIds.length ? db.select().from(persons).where(inArray(persons.id, personIds)) : [],
    eventIds.length
      ? db.select({ id: events.id, type: events.type, value: events.value, personId: eventParticipants.personId, role: eventParticipants.role })
          .from(events)
          .leftJoin(eventParticipants, eq(eventParticipants.eventId, events.id))
          .where(inArray(events.id, eventIds))
      : [],
    familyIds.length ? db.select().from(families).where(inArray(families.id, familyIds)) : []
  ])
  const extraPersonIds = [
    ...eventRows.filter(e => e.role === 'principal' && e.personId).map(e => e.personId!),
    ...familyRows.flatMap(f => [f.partner1Id, f.partner2Id]).filter((v): v is string => !!v)
  ]
  const extraPersons = extraPersonIds.length ? await db.select().from(persons).where(inArray(persons.id, extraPersonIds)) : []
  const names = new Map([...personRows, ...extraPersons].map(p => [p.id, displayName(p)]))

  const label = (c: CitationRow): string => {
    if (c.personId) return names.get(c.personId) ?? 'Persona'
    if (c.eventId) {
      const related = eventRows.filter(e => e.id === c.eventId)
      const first = related[0]
      if (!first) return 'Evento'
      const who = related.filter(e => e.role === 'principal' && e.personId).map(e => names.get(e.personId!)).filter(Boolean)
      return `${EVENT_TYPE_LABELS[first.type]}${who.length ? ` de ${who.join(' y ')}` : ''}`
    }
    const family = familyRows.find(f => f.id === c.familyId)
    if (!family) return 'Familia'
    return [family.partner1Id, family.partner2Id].filter(Boolean).map(id => names.get(id!)).join(' y ') || 'Familia'
  }

  return rows.map(({ citation, sourceTitle, sourceKind }) => ({
    id: citation.id,
    sourceId: citation.sourceId,
    sourceTitle,
    sourceKind,
    detail: citation.detail,
    transcription: citation.transcription,
    quality: citation.quality,
    personId: citation.personId,
    eventId: citation.eventId,
    familyId: citation.familyId,
    targetLabel: label(citation),
    notes: citation.notes,
    createdAt: iso(citation.createdAt)
  }))
}

const citationSelect = { citation: citations, sourceTitle: sources.title, sourceKind: sources.kind }

export async function listCitations(db: Db, filter: { sourceId?: string, eventId?: string } = {}): Promise<CitationView[]> {
  const where = filter.sourceId ? eq(citations.sourceId, filter.sourceId) : filter.eventId ? eq(citations.eventId, filter.eventId) : undefined
  const rows = await db.select(citationSelect).from(citations)
    .innerJoin(sources, eq(sources.id, citations.sourceId))
    .where(where)
    .orderBy(desc(citations.createdAt))
  return citationViews(db, rows)
}

/** Citations about the person directly, their events, and their couple events. */
export async function listCitationsForPerson(db: Db, personId: string): Promise<CitationView[]> {
  const eventIds = db.select({ id: eventParticipants.eventId }).from(eventParticipants).where(eq(eventParticipants.personId, personId))
  const familyIds = db.select({ id: families.id }).from(families).where(or(eq(families.partner1Id, personId), eq(families.partner2Id, personId)))
  const familyEventIds = db.select({ id: events.id }).from(events).where(inArray(events.familyId, familyIds))
  const rows = await db.select(citationSelect).from(citations)
    .innerJoin(sources, eq(sources.id, citations.sourceId))
    .where(or(
      eq(citations.personId, personId),
      inArray(citations.eventId, eventIds),
      inArray(citations.eventId, familyEventIds),
      inArray(citations.familyId, familyIds)
    ))
    .orderBy(asc(citations.createdAt))
  return citationViews(db, rows)
}

async function getCitation(db: Db, id: string): Promise<CitationView> {
  const rows = await db.select(citationSelect).from(citations).innerJoin(sources, eq(sources.id, citations.sourceId)).where(eq(citations.id, id))
  if (!rows.length) throw createError({ statusCode: 404, statusMessage: 'La cita no existe.' })
  const [view] = await citationViews(db, rows)
  return view!
}

export async function createCitation(db: Db, input: z.output<typeof citationInputSchema>): Promise<CitationView> {
  const [row] = await db.insert(citations).values({
    ...input,
    personId: input.personId ?? null,
    eventId: input.eventId ?? null,
    familyId: input.familyId ?? null
  }).returning({ id: citations.id })
  return getCitation(db, row!.id)
}

export async function updateCitation(db: Db, id: string, input: z.output<typeof citationPatchSchema>): Promise<CitationView> {
  const [row] = await db.update(citations).set(input).where(eq(citations.id, id)).returning({ id: citations.id })
  if (!row) throw createError({ statusCode: 404, statusMessage: 'La cita no existe.' })
  return getCitation(db, id)
}

export async function deleteCitation(db: Db, id: string): Promise<void> {
  await db.delete(citations).where(eq(citations.id, id))
}
