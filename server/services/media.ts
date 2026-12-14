import { and, desc, eq, inArray, or, type SQL } from 'drizzle-orm'
import { createError } from 'h3'
import type { z } from 'zod'
import { EVENT_TYPE_LABELS } from '../../shared/constants/domain'
import type { MediaItem, MediaLink } from '../../shared/types/api'
import { fuzzyDateSortKey, type FuzzyDate } from '../../shared/utils/dates'
import { displayName } from '../../shared/utils/names'
import type { mediaInputSchema, MediaLinkTarget, mediaPatchSchema } from '../../shared/utils/schemas'
import { citations, eventParticipants, events, families, media, mediaLinks, persons, places, sources } from '../db/schema'
import type { Db } from '../utils/db'

export interface MediaFilter {
  personId?: string
  eventId?: string
  sourceId?: string
  kind?: MediaItem['kind']
}

export async function listMedia(db: Db, filter: MediaFilter = {}): Promise<MediaItem[]> {
  const conditions: Array<SQL | undefined> = []
  if (filter.kind) conditions.push(eq(media.kind, filter.kind))
  if (filter.personId) {
    // Linked to the person, to one of their events, or set as their photo.
    const viaEvents = db.select({ id: eventParticipants.eventId }).from(eventParticipants).where(eq(eventParticipants.personId, filter.personId))
    const linked = db.select({ id: mediaLinks.mediaId }).from(mediaLinks)
      .where(or(eq(mediaLinks.personId, filter.personId), inArray(mediaLinks.eventId, viaEvents)))
    const photo = db.select({ id: persons.photoMediaId }).from(persons).where(eq(persons.id, filter.personId))
    conditions.push(or(inArray(media.id, linked), inArray(media.id, photo)))
  }
  if (filter.eventId) {
    conditions.push(inArray(media.id, db.select({ id: mediaLinks.mediaId }).from(mediaLinks).where(eq(mediaLinks.eventId, filter.eventId))))
  }
  if (filter.sourceId) {
    const viaCitations = db.select({ id: citations.id }).from(citations).where(eq(citations.sourceId, filter.sourceId))
    conditions.push(inArray(media.id, db.select({ id: mediaLinks.mediaId }).from(mediaLinks)
      .where(or(eq(mediaLinks.sourceId, filter.sourceId), inArray(mediaLinks.citationId, viaCitations)))))
  }
  const rows = await db.select({ media, placeName: places.name })
    .from(media)
    .leftJoin(places, eq(places.id, media.placeId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(media.createdAt))
  return hydrate(db, rows)
}

export async function getMedia(db: Db, id: string): Promise<MediaItem> {
  const rows = await db.select({ media, placeName: places.name }).from(media).leftJoin(places, eq(places.id, media.placeId)).where(eq(media.id, id))
  if (!rows.length) throw createError({ statusCode: 404, statusMessage: 'El archivo no existe.' })
  const [item] = await hydrate(db, rows)
  return item!
}

export async function getMediaRow(db: Db, id: string) {
  const [row] = await db.select().from(media).where(eq(media.id, id))
  if (!row) throw createError({ statusCode: 404, statusMessage: 'El archivo no existe.' })
  return row
}

async function hydrate(db: Db, rows: Array<{ media: typeof media.$inferSelect, placeName: string | null }>): Promise<MediaItem[]> {
  if (rows.length === 0) return []
  const links = await db.select().from(mediaLinks).where(inArray(mediaLinks.mediaId, rows.map(r => r.media.id)))
  const labels = await linkLabels(db, links)
  return rows.map(({ media: m, placeName }) => ({
    id: m.id,
    kind: m.kind,
    title: m.title,
    description: m.description,
    pathname: m.pathname,
    contentType: m.contentType,
    size: m.size,
    date: (m.date as FuzzyDate | null) ?? null,
    placeId: m.placeId,
    placeName,
    createdAt: m.createdAt.toISOString(),
    url: `/api/media/${m.id}/file`,
    links: links.filter(l => l.mediaId === m.id).map(l => ({
      id: l.id,
      personId: l.personId,
      eventId: l.eventId,
      familyId: l.familyId,
      sourceId: l.sourceId,
      citationId: l.citationId,
      label: labels.get(l.id) ?? ''
    }))
  }))
}

async function linkLabels(db: Db, links: Array<typeof mediaLinks.$inferSelect>): Promise<Map<string, string>> {
  const ids = (key: keyof typeof links[number]) => links.map(l => l[key]).filter((v): v is string => typeof v === 'string')
  const [personRows, eventRows, familyRows, sourceRows, citationRows] = await Promise.all([
    ids('personId').length ? db.select().from(persons).where(inArray(persons.id, ids('personId'))) : [],
    ids('eventId').length
      ? db.select({ id: events.id, type: events.type, person: persons })
          .from(events)
          .leftJoin(eventParticipants, and(eq(eventParticipants.eventId, events.id), eq(eventParticipants.role, 'principal')))
          .leftJoin(persons, eq(persons.id, eventParticipants.personId))
          .where(inArray(events.id, ids('eventId')))
      : [],
    ids('familyId').length ? db.select().from(families).where(inArray(families.id, ids('familyId'))) : [],
    ids('sourceId').length ? db.select({ id: sources.id, title: sources.title }).from(sources).where(inArray(sources.id, ids('sourceId'))) : [],
    ids('citationId').length
      ? db.select({ id: citations.id, detail: citations.detail, title: sources.title }).from(citations)
          .innerJoin(sources, eq(sources.id, citations.sourceId))
          .where(inArray(citations.id, ids('citationId')))
      : []
  ])
  const partnerIds = familyRows.flatMap(f => [f.partner1Id, f.partner2Id]).filter((v): v is string => !!v)
  const partners = partnerIds.length ? await db.select().from(persons).where(inArray(persons.id, partnerIds)) : []
  const nameOf = new Map([...personRows, ...partners].map(p => [p.id, displayName(p)]))

  const labels = new Map<string, string>()
  for (const l of links) {
    let label = ''
    if (l.personId) label = nameOf.get(l.personId) ?? 'Persona'
    else if (l.eventId) {
      const rows = eventRows.filter(e => e.id === l.eventId)
      const who = rows.map(r => (r.person ? displayName(r.person) : null)).filter(Boolean)
      label = rows[0] ? `${EVENT_TYPE_LABELS[rows[0].type]}${who.length ? ` de ${who.join(' y ')}` : ''}` : 'Evento'
    } else if (l.familyId) {
      const f = familyRows.find(r => r.id === l.familyId)
      label = f ? [f.partner1Id, f.partner2Id].filter(Boolean).map(id => nameOf.get(id!)).join(' y ') : 'Familia'
    } else if (l.sourceId) label = sourceRows.find(s => s.id === l.sourceId)?.title ?? 'Fuente'
    else if (l.citationId) {
      const c = citationRows.find(r => r.id === l.citationId)
      label = c ? [c.title, c.detail].filter(Boolean).join(', ') : 'Cita'
    }
    labels.set(l.id, label)
  }
  return labels
}

/**
 * Registers an uploaded file. Pathnames are content hashes, so a file that is already registered
 * is not duplicated: the existing item gets the new links and is returned with `duplicate: true`.
 */
export async function createMedia(db: Db, input: z.output<typeof mediaInputSchema>): Promise<MediaItem & { duplicate: boolean }> {
  const { links, ...fields } = input
  const [existing] = await db.select({ id: media.id }).from(media).where(eq(media.pathname, fields.pathname))
  if (existing) {
    for (const link of links) await addMediaLink(db, existing.id, link)
    return { ...await getMedia(db, existing.id), duplicate: true }
  }
  const [row] = await db.insert(media).values({
    ...fields,
    description: fields.description ?? null,
    date: fields.date ?? null,
    dateSort: fuzzyDateSortKey(fields.date ?? null),
    placeId: fields.placeId ?? null
  }).returning({ id: media.id })
  for (const link of links) await addMediaLink(db, row!.id, link)
  return { ...await getMedia(db, row!.id), duplicate: false }
}

export async function updateMedia(db: Db, id: string, input: z.output<typeof mediaPatchSchema>): Promise<MediaItem> {
  const set: Partial<typeof media.$inferInsert> = { ...input }
  if (input.date !== undefined) set.dateSort = fuzzyDateSortKey(input.date)
  const [row] = await db.update(media).set(set).where(eq(media.id, id)).returning({ id: media.id })
  if (!row) throw createError({ statusCode: 404, statusMessage: 'El archivo no existe.' })
  return getMedia(db, id)
}

/** Deletes the database row and returns the stored pathname so the caller can delete the file. */
export async function deleteMedia(db: Db, id: string): Promise<string> {
  const row = await getMediaRow(db, id)
  await db.delete(media).where(eq(media.id, id))
  return row.pathname
}

export async function addMediaLink(db: Db, mediaId: string, target: MediaLinkTarget): Promise<MediaLink> {
  const values = {
    mediaId,
    personId: target.personId ?? null,
    eventId: target.eventId ?? null,
    familyId: target.familyId ?? null,
    sourceId: target.sourceId ?? null,
    citationId: target.citationId ?? null
  }
  const existing = await db.select().from(mediaLinks).where(and(
    eq(mediaLinks.mediaId, mediaId),
    ...(['personId', 'eventId', 'familyId', 'sourceId', 'citationId'] as const)
      .filter(k => values[k])
      .map(k => eq(mediaLinks[k], values[k]!))
  ))
  const [row] = existing.length ? existing : await db.insert(mediaLinks).values(values).returning()
  const labels = await linkLabels(db, [row!])
  return {
    id: row!.id,
    personId: row!.personId,
    eventId: row!.eventId,
    familyId: row!.familyId,
    sourceId: row!.sourceId,
    citationId: row!.citationId,
    label: labels.get(row!.id) ?? ''
  }
}

export async function removeMediaLink(db: Db, linkId: string): Promise<void> {
  await db.delete(mediaLinks).where(eq(mediaLinks.id, linkId))
}
