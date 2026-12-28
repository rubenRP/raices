/**
 * People, names and family links. Services take the database as an argument and use explicit
 * imports (no Nitro auto-imports) so they can be tested against an in-memory PGlite database.
 */
import { and, asc, desc, eq, inArray, isNotNull, isNull, ne, or } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import type { ChildRelation, EventType, FamilyKind } from '../../shared/constants/domain'
import type {
  ChildLink,
  FamilyView,
  GraphFamily,
  Person,
  PersonDetail,
  PersonListItem,
  PersonName,
  PersonSummary,
  VitalSummary
} from '../../shared/types/api'
import type { FuzzyDate } from '../../shared/utils/dates'
import type { Locale } from '../../shared/utils/locale'
import type { z } from 'zod'
import type {
  addRelativeSchema,
  personInputSchema,
  personNameInputSchema,
  personNamePatchSchema,
  personPatchSchema
} from '../../shared/utils/schemas'
import {
  citations,
  eventParticipants,
  events,
  families,
  familyChildren,
  mediaLinks,
  personNames,
  persons,
  places
} from '../db/schema'
import type { Db } from '../utils/db'
import { appError } from '../utils/errors'
import { listCitationsForPerson } from './sources'
import { listEvents } from './events'
import { listMedia } from './media'
import { listTasks } from './tasks'

type PersonRow = typeof persons.$inferSelect

const VITAL_TYPES: EventType[] = ['birth', 'baptism', 'death', 'burial', 'occupation']

export function iso(date: Date | string | null): string {
  if (!date) return ''
  return typeof date === 'string' ? date : date.toISOString()
}

/** Builds summaries (with birth/death, occupation and photo) for the given people, or for everybody. */
export async function summarize(db: Db, rows: PersonRow[]): Promise<PersonSummary[]> {
  if (rows.length === 0) return []
  const ids = rows.map(r => r.id)
  const among = (column: typeof eventParticipants.personId | typeof mediaLinks.personId) => ids.length > 500 ? undefined : inArray(column, ids)
  const vitalsQuery = db
    .select({
      personId: eventParticipants.personId,
      type: events.type,
      value: events.value,
      date: events.date,
      dateSort: events.dateSort,
      placeName: places.name
    })
    .from(eventParticipants)
    .innerJoin(events, eq(events.id, eventParticipants.eventId))
    .leftJoin(places, eq(places.id, events.placeId))
    .where(and(
      eq(eventParticipants.role, 'principal'),
      inArray(events.type, VITAL_TYPES),
      among(eventParticipants.personId)
    ))
  /** Where each person is in their profile photo. */
  const regionsQuery = db
    .select({ personId: persons.id, region: mediaLinks.region })
    .from(mediaLinks)
    .innerJoin(persons, and(eq(persons.id, mediaLinks.personId), eq(persons.photoMediaId, mediaLinks.mediaId)))
    .where(and(isNotNull(mediaLinks.region), among(mediaLinks.personId)))
  const [vitals, regions] = await Promise.all([vitalsQuery, rows.some(r => r.photoMediaId) ? regionsQuery : []])
  const regionOf = new Map(regions.map(r => [r.personId, r.region]))

  const byPerson = new Map<string, typeof vitals>()
  for (const v of vitals) {
    const list = byPerson.get(v.personId) ?? []
    list.push(v)
    byPerson.set(v.personId, list)
  }

  const pick = (list: typeof vitals, preferred: EventType, fallback: EventType): VitalSummary | null => {
    const found = list.find(v => v.type === preferred) ?? list.find(v => v.type === fallback)
    return found ? { type: found.type, date: (found.date as FuzzyDate | null) ?? null, placeName: found.placeName } : null
  }

  return rows.map((row) => {
    const list = byPerson.get(row.id) ?? []
    const occupations = list
      .filter(v => v.type === 'occupation' && v.value)
      .sort((a, b) => (b.dateSort ?? 0) - (a.dateSort ?? 0))
    return {
      id: row.id,
      givenNames: row.givenNames,
      surname1: row.surname1,
      surname2: row.surname2,
      nickname: row.nickname,
      sex: row.sex,
      living: row.living,
      photoMediaId: row.photoMediaId,
      photoRegion: regionOf.get(row.id) ?? null,
      birth: pick(list, 'birth', 'baptism'),
      death: pick(list, 'death', 'burial'),
      occupation: occupations[0]?.value ?? null
    }
  })
}

export async function summariesByIds(db: Db, ids: string[]): Promise<Map<string, PersonSummary>> {
  const unique = [...new Set(ids)]
  if (unique.length === 0) return new Map()
  const rows = await db.select().from(persons).where(inArray(persons.id, unique))
  const summaries = await summarize(db, rows)
  return new Map(summaries.map(s => [s.id, s]))
}

export async function listPersons(db: Db): Promise<PersonSummary[]> {
  const rows = await db.select().from(persons).orderBy(asc(persons.surname1), asc(persons.surname2), asc(persons.givenNames))
  return summarize(db, rows)
}

/**
 * Everyone with their other names, for the pickers and the search. Apart from `listPersons()`
 * because share links are built on that one, and these names must not reach them.
 */
export async function listPersonsWithNames(db: Db): Promise<PersonListItem[]> {
  const [people, names] = await Promise.all([
    listPersons(db),
    db.select({ personId: personNames.personId, givenNames: personNames.givenNames, surname1: personNames.surname1, surname2: personNames.surname2 })
      .from(personNames)
      .orderBy(asc(personNames.createdAt))
  ])
  const byPerson = new Map<string, string[]>()
  for (const { personId, givenNames, surname1, surname2 } of names) {
    const name = [givenNames, surname1, surname2].map(part => part.trim()).filter(Boolean).join(' ')
    if (name) byPerson.set(personId, [...byPerson.get(personId) ?? [], name])
  }
  return people.map(p => ({ ...p, otherNames: byPerson.get(p.id) ?? [] }))
}

export async function getPersonRow(db: Db, id: string): Promise<PersonRow> {
  const [row] = await db.select().from(persons).where(eq(persons.id, id))
  if (!row) throw appError(404, 'personNotFound')
  return row
}

async function toPerson(db: Db, row: PersonRow): Promise<Person> {
  const [summary] = await summarize(db, [row])
  return { ...summary!, notes: row.notes, createdAt: iso(row.createdAt), updatedAt: iso(row.updatedAt) }
}

export async function createPerson(db: Db, input: z.output<typeof personInputSchema>): Promise<Person> {
  const [row] = await db.insert(persons).values(input).returning()
  return toPerson(db, row!)
}

export async function updatePerson(db: Db, id: string, input: z.output<typeof personPatchSchema>): Promise<Person> {
  await getPersonRow(db, id)
  const [row] = await db.update(persons).set(input).where(eq(persons.id, id)).returning()
  return toPerson(db, row!)
}

export async function deletePerson(db: Db, id: string): Promise<void> {
  await getPersonRow(db, id)
  await db.transaction(async (tx) => {
    await deleteOwnEvents(tx, id)
    await tx.delete(persons).where(eq(persons.id, id))
    await deleteEmptyFamilies(tx)
  })
}

/**
 * Deletes the events about this person and nobody else, with their citations. The ones shared with
 * another principal, or of a couple, stay for the rest.
 */
async function deleteOwnEvents(db: Db, personId: string): Promise<void> {
  const others = alias(eventParticipants, 'others')
  const own = await db
    .select({ id: events.id })
    .from(events)
    .innerJoin(eventParticipants, and(
      eq(eventParticipants.eventId, events.id),
      eq(eventParticipants.personId, personId),
      eq(eventParticipants.role, 'principal')
    ))
    .leftJoin(others, and(eq(others.eventId, events.id), eq(others.role, 'principal'), ne(others.personId, personId)))
    .where(and(isNull(events.familyId), isNull(others.id)))
  if (own.length) await db.delete(events).where(inArray(events.id, own.map(e => e.id)))
}

/** Families left with nobody in them are noise. */
async function deleteEmptyFamilies(db: Db): Promise<void> {
  const orphans = await db
    .select({ id: families.id })
    .from(families)
    .leftJoin(familyChildren, eq(familyChildren.familyId, families.id))
    .where(and(isNull(families.partner1Id), isNull(families.partner2Id), isNull(familyChildren.childId)))
  if (orphans.length) await db.delete(families).where(inArray(families.id, orphans.map(o => o.id)))
}

/* ---------------------------------- names --------------------------------- */

export async function listNames(db: Db, personId: string): Promise<PersonName[]> {
  return db.select({
    id: personNames.id,
    personId: personNames.personId,
    kind: personNames.kind,
    givenNames: personNames.givenNames,
    surname1: personNames.surname1,
    surname2: personNames.surname2,
    note: personNames.note
  }).from(personNames).where(eq(personNames.personId, personId)).orderBy(asc(personNames.createdAt))
}

export async function addName(db: Db, personId: string, input: z.output<typeof personNameInputSchema>): Promise<PersonName> {
  await getPersonRow(db, personId)
  const [row] = await db.insert(personNames).values({ ...input, personId }).returning()
  const { createdAt: _createdAt, ...name } = row!
  return name
}

export async function updateName(db: Db, id: string, input: z.output<typeof personNamePatchSchema>): Promise<PersonName> {
  const [row] = await db.update(personNames).set(input).where(eq(personNames.id, id)).returning()
  if (!row) throw appError(404, 'nameNotFound')
  const { createdAt: _createdAt, ...name } = row
  return name
}

export async function deleteName(db: Db, id: string): Promise<void> {
  await db.delete(personNames).where(eq(personNames.id, id))
}

/* -------------------------------- families -------------------------------- */

type FamilyRow = typeof families.$inferSelect

async function familyViews(db: Db, rows: FamilyRow[]): Promise<FamilyView[]> {
  if (rows.length === 0) return []
  const ids = rows.map(f => f.id)
  const links = await db.select().from(familyChildren).where(inArray(familyChildren.familyId, ids))
  const personIds = [
    ...rows.flatMap(f => [f.partner1Id, f.partner2Id]).filter((v): v is string => !!v),
    ...links.map(l => l.childId)
  ]
  const summaries = await summariesByIds(db, personIds)
  return rows.map((f) => {
    const children: ChildLink[] = links
      .filter(l => l.familyId === f.id)
      .map(l => ({ person: summaries.get(l.childId)!, relation: l.relation, sortOrder: l.sortOrder }))
      .filter(c => c.person)
      .sort((a, b) => a.sortOrder - b.sortOrder
        || (a.person.birth?.date?.start.year ?? 9999) - (b.person.birth?.date?.start.year ?? 9999))
    return {
      id: f.id,
      kind: f.kind,
      notes: f.notes,
      partner1: f.partner1Id ? summaries.get(f.partner1Id) ?? null : null,
      partner2: f.partner2Id ? summaries.get(f.partner2Id) ?? null : null,
      children
    }
  })
}

export async function getFamilyRow(db: Db, id: string): Promise<FamilyRow> {
  const [row] = await db.select().from(families).where(eq(families.id, id))
  if (!row) throw appError(404, 'familyNotFound')
  return row
}

export async function getFamily(db: Db, id: string): Promise<FamilyView> {
  const [view] = await familyViews(db, [await getFamilyRow(db, id)])
  return view!
}

export async function createFamily(db: Db, input: { partner1Id?: string | null, partner2Id?: string | null, kind?: FamilyKind, notes?: string | null }): Promise<FamilyView> {
  if (input.partner1Id && input.partner1Id === input.partner2Id) {
    throw appError(400, 'selfPartner')
  }
  const [row] = await db.insert(families).values({
    partner1Id: input.partner1Id ?? null,
    partner2Id: input.partner2Id ?? null,
    kind: input.kind ?? 'marriage',
    notes: input.notes ?? null
  }).returning()
  return getFamily(db, row!.id)
}

export async function updateFamily(db: Db, id: string, input: { partner1Id?: string | null, partner2Id?: string | null, kind?: FamilyKind, notes?: string | null }): Promise<FamilyView> {
  const current = await getFamilyRow(db, id)
  const p1 = input.partner1Id !== undefined ? input.partner1Id : current.partner1Id
  const p2 = input.partner2Id !== undefined ? input.partner2Id : current.partner2Id
  if (p1 && p1 === p2) throw appError(400, 'selfPartner')
  await db.update(families).set(input).where(eq(families.id, id))
  return getFamily(db, id)
}

export async function deleteFamily(db: Db, id: string): Promise<void> {
  await db.delete(families).where(eq(families.id, id))
}

export async function setChild(db: Db, familyId: string, childId: string, relation: ChildRelation = 'biological', sortOrder?: number): Promise<void> {
  const family = await getFamilyRow(db, familyId)
  await getPersonRow(db, childId)
  if (family.partner1Id === childId || family.partner2Id === childId) {
    throw appError(400, 'selfChild')
  }
  if (await anyIsAncestorOf(db, [childId], [family.partner1Id, family.partner2Id].filter((v): v is string => !!v))) {
    throw appError(400, 'ancestorCycle')
  }
  const order = sortOrder ?? (await db.select({ id: familyChildren.childId }).from(familyChildren).where(eq(familyChildren.familyId, familyId))).length
  await db.insert(familyChildren)
    .values({ familyId, childId, relation, sortOrder: order })
    .onConflictDoUpdate({
      target: [familyChildren.familyId, familyChildren.childId],
      set: { relation, ...(sortOrder !== undefined ? { sortOrder } : {}) }
    })
}

export async function removeChild(db: Db, familyId: string, childId: string): Promise<void> {
  await db.delete(familyChildren).where(and(eq(familyChildren.familyId, familyId), eq(familyChildren.childId, childId)))
  await deleteEmptyFamilies(db)
}

/** True when any of `candidates` is one of `people` or an ancestor of any of them. Guards against cycles. */
async function anyIsAncestorOf(db: Db, candidates: string[], people: string[]): Promise<boolean> {
  const seen = new Set<string>()
  let frontier = people
  while (frontier.length) {
    if (candidates.some(c => frontier.includes(c))) return true
    frontier.forEach(p => seen.add(p))
    const parents = await db
      .select({ p1: families.partner1Id, p2: families.partner2Id })
      .from(familyChildren)
      .innerJoin(families, eq(families.id, familyChildren.familyId))
      .where(inArray(familyChildren.childId, frontier))
    frontier = [...new Set(parents.flatMap(r => [r.p1, r.p2]).filter((v): v is string => !!v && !seen.has(v)))]
  }
  return false
}

/* ------------------------------ add a relative ----------------------------- */

/**
 * Links a relative to a person, creating the family records needed:
 * - father/mother/parent: puts the relative as a partner of the person's first parent family
 *   (creating it if the person has none, or if the free slot is taken).
 * - partner: creates a new family with both as partners.
 * - child: adds the child to the given family, or to the person's single-parent family.
 * - sibling: puts both as biological children of one family, which has no partners while the
 *   parents are unknown.
 *
 * If they cannot be linked, nothing is saved: not the new person either.
 */
export async function addRelative(db: Db, personId: string, input: AddRelative): Promise<RelativeLink> {
  return db.transaction(tx => linkRelative(tx, personId, input))
}

type AddRelative = z.output<typeof addRelativeSchema>
type RelativeLink = { relativeId: string, familyId: string }

async function linkRelative(db: Db, personId: string, input: AddRelative): Promise<RelativeLink> {
  const person = await getPersonRow(db, personId)
  let relativeId: string
  if (input.existingPersonId) {
    if (input.existingPersonId === personId) {
      throw appError(400, 'selfRelation')
    }
    relativeId = (await getPersonRow(db, input.existingPersonId)).id
  } else {
    const newPerson = { ...input.newPerson! }
    if (input.kind === 'father') newPerson.sex = 'male'
    if (input.kind === 'mother') newPerson.sex = 'female'
    const [row] = await db.insert(persons).values(newPerson).returning({ id: persons.id })
    relativeId = row!.id
  }

  if (input.kind === 'partner') {
    const family = await createFamily(db, orderPartners(person, relativeId, input.familyKind))
    return { relativeId, familyId: family.id }
  }

  if (input.kind === 'child') {
    let familyId = input.familyId
    if (familyId) {
      const family = await getFamilyRow(db, familyId)
      if (family.partner1Id !== personId && family.partner2Id !== personId) {
        throw appError(400, 'familyNotOfPerson')
      }
    } else {
      const own = await db.select().from(families)
        .where(or(and(eq(families.partner1Id, personId), isNull(families.partner2Id)), and(eq(families.partner2Id, personId), isNull(families.partner1Id))))
      familyId = own[0]?.id ?? (await createFamily(db, orderPartners(person, null, input.familyKind))).id
    }
    await setChild(db, familyId, relativeId, input.childRelation)
    return { relativeId, familyId }
  }

  if (input.kind === 'sibling') {
    return { relativeId, familyId: await linkSiblings(db, personId, relativeId) }
  }

  // Parents
  const relative = await getPersonRow(db, relativeId)
  const parentLinks = await db
    .select({ family: families, relation: familyChildren.relation })
    .from(familyChildren)
    .innerJoin(families, eq(families.id, familyChildren.familyId))
    .where(and(eq(familyChildren.childId, personId), eq(familyChildren.relation, input.childRelation)))

  const preferMother = input.kind === 'mother' || (input.kind === 'parent' && relative.sex === 'female')
  const preferFather = input.kind === 'father' || (input.kind === 'parent' && relative.sex === 'male')
  /** Free partner slot for the new parent; partner1 is the father and partner2 the mother when known. */
  const slotFor = (f: FamilyRow): 'partner1Id' | 'partner2Id' | null => {
    if (f.partner1Id && f.partner2Id) return null
    if (preferMother) return f.partner2Id ? null : 'partner2Id'
    if (preferFather) return f.partner1Id ? null : 'partner1Id'
    return f.partner1Id ? 'partner2Id' : 'partner1Id'
  }

  const already = parentLinks.find(l => l.family.partner1Id === relativeId || l.family.partner2Id === relativeId)
  if (already) return { relativeId, familyId: already.family.id }

  for (const link of parentLinks) {
    const slot = slotFor(link.family)
    if (slot) {
      // The new parent is a parent of everyone in the family, not only of this person.
      if (await anyIsAncestorOf(db, await childIdsOf(db, link.family.id), [relativeId])) {
        throw appError(400, 'treeCycle')
      }
      // Siblings of unknown parents: the union starts with its first partner.
      const kind = hasParents(link.family) ? link.family.kind : input.familyKind
      await db.update(families).set({ [slot]: relativeId, kind }).where(eq(families.id, link.family.id))
      return { relativeId, familyId: link.family.id }
    }
  }

  const family = await createFamily(db, {
    partner1Id: preferMother ? null : relativeId,
    partner2Id: preferMother ? relativeId : null,
    kind: input.familyKind
  })
  await setChild(db, family.id, personId, input.childRelation)
  return { relativeId, familyId: family.id }
}

const hasParents = (f: FamilyRow) => !!(f.partner1Id || f.partner2Id)

async function childIdsOf(db: Db, familyId: string): Promise<string[]> {
  const rows = await db.select({ id: familyChildren.childId }).from(familyChildren).where(eq(familyChildren.familyId, familyId))
  return rows.map(r => r.id)
}

async function biologicalFamilyOf(db: Db, personId: string): Promise<FamilyRow | null> {
  const [row] = await db
    .select({ family: families })
    .from(familyChildren)
    .innerJoin(families, eq(families.id, familyChildren.familyId))
    .where(and(eq(familyChildren.childId, personId), eq(familyChildren.relation, 'biological')))
    .orderBy(asc(families.createdAt))
    .limit(1)
  return row?.family ?? null
}

/**
 * Makes two people children of the same family and returns its id. Whichever of them already has a
 * family brings the other into it; if both do, they can only be joined while the parents of one
 * are unknown.
 */
async function linkSiblings(db: Db, personId: string, siblingId: string): Promise<string> {
  const own = await biologicalFamilyOf(db, personId)
  const theirs = await biologicalFamilyOf(db, siblingId)
  if (own && own.id === theirs?.id) return own.id
  if (await anyIsAncestorOf(db, [personId], [siblingId]) || await anyIsAncestorOf(db, [siblingId], [personId])) {
    throw appError(400, 'treeCycle')
  }

  if (own && theirs) {
    if (hasParents(own) && hasParents(theirs)) throw appError(400, 'siblingOtherParents')
    const [from, into] = hasParents(own) ? [theirs, own] : [own, theirs]
    await mergeFamily(db, from, into)
    return into.id
  }

  // Nothing is known about the parents' union, so it is not recorded as a marriage.
  const familyId = own?.id ?? theirs?.id ?? (await createFamily(db, { kind: 'unknown' })).id
  if (!own) await setChild(db, familyId, personId)
  if (!theirs) await setChild(db, familyId, siblingId)
  return familyId
}

/** Moves everything in `from`, a family without known parents, into `into`, and deletes `from`. */
async function mergeFamily(db: Db, from: FamilyRow, into: FamilyRow): Promise<void> {
  const links = await db.select().from(familyChildren).where(eq(familyChildren.familyId, from.id)).orderBy(asc(familyChildren.sortOrder))
  const parents = [into.partner1Id, into.partner2Id].filter((v): v is string => !!v)
  if (await anyIsAncestorOf(db, links.map(l => l.childId), parents)) throw appError(400, 'ancestorCycle')

  const present = new Set(await childIdsOf(db, into.id))
  for (const link of links) {
    if (!present.has(link.childId)) await setChild(db, into.id, link.childId, link.relation)
  }
  // An imported family can have these even without parents; deleting it would delete them too.
  await db.update(events).set({ familyId: into.id }).where(eq(events.familyId, from.id))
  await db.update(citations).set({ familyId: into.id }).where(eq(citations.familyId, from.id))
  await db.update(mediaLinks).set({ familyId: into.id }).where(eq(mediaLinks.familyId, from.id))
  if (from.notes) {
    await db.update(families).set({ notes: [into.notes, from.notes].filter(Boolean).join('\n\n') }).where(eq(families.id, into.id))
  }
  await deleteFamily(db, from.id)
}

/** Partner 1 is the man when the sex is known, to keep charts consistent (father left, mother right). */
function orderPartners(person: PersonRow, otherId: string | null, kind: FamilyKind) {
  return person.sex === 'female'
    ? { partner1Id: otherId, partner2Id: person.id, kind }
    : { partner1Id: person.id, partner2Id: otherId, kind }
}

/* --------------------------------- detail --------------------------------- */

/** Citation and document labels are written in `locale`. */
export async function getPersonDetail(db: Db, id: string, locale: Locale): Promise<PersonDetail> {
  const row = await getPersonRow(db, id)
  const person = await toPerson(db, row)

  const parentRows = await db
    .select({ family: families, relation: familyChildren.relation })
    .from(familyChildren)
    .innerJoin(families, eq(families.id, familyChildren.familyId))
    .where(eq(familyChildren.childId, id))
  const parentViews = await familyViews(db, parentRows.map(r => r.family))
  const parentFamilies = parentViews.map((view, i) => ({ ...view, relation: parentRows[i]!.relation }))

  const ownRows = await db.select().from(families)
    .where(or(eq(families.partner1Id, id), eq(families.partner2Id, id)))
    .orderBy(asc(families.createdAt))
  const ownFamilies = await familyViews(db, ownRows)

  const [names, eventList, citations, mediaList, tasks] = await Promise.all([
    listNames(db, id),
    listEvents(db, { personId: id, familyIds: ownRows.map(f => f.id) }),
    listCitationsForPerson(db, id, locale),
    listMedia(db, { personId: id }, locale),
    listTasks(db, { personId: id })
  ])

  return { person, names, parentFamilies, families: ownFamilies, events: eventList, citations, media: mediaList, tasks }
}

/* ---------------------------------- graph --------------------------------- */

export async function getGraph(db: Db): Promise<{ persons: PersonSummary[], families: GraphFamily[] }> {
  const [personList, familyRows, links] = await Promise.all([
    listPersons(db),
    db.select().from(families).orderBy(asc(families.createdAt)),
    db.select().from(familyChildren).orderBy(asc(familyChildren.sortOrder))
  ])
  const byFamily = new Map<string, GraphFamily['children']>()
  for (const l of links) {
    const list = byFamily.get(l.familyId) ?? []
    list.push({ childId: l.childId, relation: l.relation, sortOrder: l.sortOrder })
    byFamily.set(l.familyId, list)
  }
  return {
    persons: personList,
    families: familyRows.map(f => ({
      id: f.id,
      kind: f.kind,
      partner1Id: f.partner1Id,
      partner2Id: f.partner2Id,
      children: byFamily.get(f.id) ?? []
    }))
  }
}

export async function recentPersons(db: Db, limit = 6): Promise<PersonSummary[]> {
  const rows = await db.select().from(persons).orderBy(desc(persons.updatedAt)).limit(limit)
  return summarize(db, rows)
}
