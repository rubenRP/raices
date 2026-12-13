import { and, asc, count, eq, inArray, isNotNull, or, sql } from 'drizzle-orm'
import { createError } from 'h3'
import type { z } from 'zod'
import { FAMILY_EVENT_TYPES } from '../../shared/constants/domain'
import type { EventView } from '../../shared/types/api'
import { fuzzyDateSortKey, type FuzzyDate } from '../../shared/utils/dates'
import { displayName } from '../../shared/utils/names'
import type { eventInputSchema } from '../../shared/utils/schemas'
import { citations, eventParticipants, events, families, mediaLinks, persons, places } from '../db/schema'
import type { Db } from '../utils/db'

export interface EventFilter {
  /** Events where the person takes part in any role. */
  personId?: string
  /** Couple events of these families. */
  familyIds?: string[]
  placeId?: string
  /** Only events with a place that has coordinates. */
  mappedOnly?: boolean
}

export async function listEvents(db: Db, filter: EventFilter = {}): Promise<EventView[]> {
  const conditions = []
  if (filter.personId || filter.familyIds?.length) {
    const byPerson = filter.personId
      ? inArray(events.id, db.select({ id: eventParticipants.eventId }).from(eventParticipants).where(eq(eventParticipants.personId, filter.personId)))
      : undefined
    const byFamily = filter.familyIds?.length ? inArray(events.familyId, filter.familyIds) : undefined
    conditions.push(or(byPerson, byFamily))
  }
  if (filter.placeId) conditions.push(eq(events.placeId, filter.placeId))
  if (filter.mappedOnly) conditions.push(and(isNotNull(places.latitude), isNotNull(places.longitude)))

  const rows = await db
    .select({ event: events, place: places, family: families })
    .from(events)
    .leftJoin(places, eq(places.id, events.placeId))
    .leftJoin(families, eq(families.id, events.familyId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(sql`${events.dateSort} asc nulls last`, asc(events.createdAt))

  return hydrate(db, rows)
}

export async function getEvent(db: Db, id: string): Promise<EventView> {
  const rows = await db
    .select({ event: events, place: places, family: families })
    .from(events)
    .leftJoin(places, eq(places.id, events.placeId))
    .leftJoin(families, eq(families.id, events.familyId))
    .where(eq(events.id, id))
  if (!rows.length) throw createError({ statusCode: 404, statusMessage: 'El evento no existe.' })
  const [view] = await hydrate(db, rows)
  return view!
}

type Row = { event: typeof events.$inferSelect, place: typeof places.$inferSelect | null, family: typeof families.$inferSelect | null }

async function hydrate(db: Db, rows: Row[]): Promise<EventView[]> {
  if (rows.length === 0) return []
  const ids = rows.map(r => r.event.id)
  const [participants, citationCounts, mediaCounts] = await Promise.all([
    db.select({ participant: eventParticipants, person: persons })
      .from(eventParticipants)
      .innerJoin(persons, eq(persons.id, eventParticipants.personId))
      .where(inArray(eventParticipants.eventId, ids)),
    db.select({ eventId: citations.eventId, n: count() }).from(citations).where(inArray(citations.eventId, ids)).groupBy(citations.eventId),
    db.select({ eventId: mediaLinks.eventId, n: count() }).from(mediaLinks).where(inArray(mediaLinks.eventId, ids)).groupBy(mediaLinks.eventId)
  ])
  const citationsBy = new Map(citationCounts.map(c => [c.eventId, Number(c.n)]))
  const mediaBy = new Map(mediaCounts.map(c => [c.eventId, Number(c.n)]))

  return rows.map(({ event, place, family }) => ({
    id: event.id,
    type: event.type,
    value: event.value,
    date: (event.date as FuzzyDate | null) ?? null,
    dateSort: event.dateSort,
    placeId: event.placeId,
    place: place
      ? { id: place.id, name: place.name, municipality: place.municipality, province: place.province, latitude: place.latitude, longitude: place.longitude }
      : null,
    familyId: event.familyId,
    familyPartnerIds: family ? [family.partner1Id, family.partner2Id].filter((v): v is string => !!v) : [],
    description: event.description,
    notes: event.notes,
    participants: participants
      .filter(p => p.participant.eventId === event.id)
      .map(p => ({
        id: p.participant.id,
        personId: p.participant.personId,
        role: p.participant.role,
        note: p.participant.note,
        name: displayName(p.person)
      })),
    citationCount: citationsBy.get(event.id) ?? 0,
    mediaCount: mediaBy.get(event.id) ?? 0
  }))
}

type EventInput = z.output<typeof eventInputSchema>

function validate(input: EventInput) {
  if (FAMILY_EVENT_TYPES.includes(input.type) && !input.familyId) {
    throw createError({ statusCode: 400, statusMessage: 'Este tipo de evento necesita una pareja.' })
  }
  const seen = new Set<string>()
  for (const p of input.participants) {
    const key = `${p.personId}:${p.role}`
    if (seen.has(key)) throw createError({ statusCode: 400, statusMessage: 'Hay una persona repetida con el mismo papel.' })
    seen.add(key)
  }
}

function columns(input: EventInput) {
  return {
    type: input.type,
    value: input.value ?? null,
    date: input.date ?? null,
    dateSort: fuzzyDateSortKey(input.date ?? null),
    placeId: input.placeId ?? null,
    familyId: input.familyId ?? null,
    description: input.description ?? null,
    notes: input.notes ?? null
  }
}

export async function createEvent(db: Db, input: EventInput): Promise<EventView> {
  validate(input)
  const [row] = await db.insert(events).values(columns(input)).returning({ id: events.id })
  if (input.participants.length) {
    await db.insert(eventParticipants).values(input.participants.map(p => ({ ...p, note: p.note ?? null, eventId: row!.id })))
  }
  return getEvent(db, row!.id)
}

/** Replaces the event, including its participant list. */
export async function updateEvent(db: Db, id: string, input: EventInput): Promise<EventView> {
  validate(input)
  const [row] = await db.update(events).set(columns(input)).where(eq(events.id, id)).returning({ id: events.id })
  if (!row) throw createError({ statusCode: 404, statusMessage: 'El evento no existe.' })
  await db.delete(eventParticipants).where(eq(eventParticipants.eventId, id))
  if (input.participants.length) {
    await db.insert(eventParticipants).values(input.participants.map(p => ({ ...p, note: p.note ?? null, eventId: id })))
  }
  return getEvent(db, id)
}

export async function deleteEvent(db: Db, id: string): Promise<void> {
  await db.delete(events).where(eq(events.id, id))
}
