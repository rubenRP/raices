/**
 * Share links: read-only access to one tree or one person's page for whoever has the link, without
 * signing in. Everything under /api/shared comes from here, so this file decides what gets out:
 *
 * - Only what the page draws is sent, not the rest of the tree. Research tasks are never included.
 * - Living people (`countsAsLiving`) keep their place in the tree but not their name or data, and
 *   the events and files about them are left out, unless the link includes them.
 * - Files and notes are left out unless the link includes them.
 */
import { desc, eq } from 'drizzle-orm'
import type { z } from 'zod'
import type { EventView, FamilyView, MediaItem, PersonSummary, SharedPerson, SharedTree, SharedView, ShareLink } from '../../shared/types/api'
import { newShareToken } from '../../shared/utils/access'
import { countsAsLiving } from '../../shared/utils/living'
import type { Locale } from '../../shared/utils/locale'
import { mediaTitle } from '../../shared/utils/media'
import { displayName } from '../../shared/utils/names'
import type { shareLinkInputSchema } from '../../shared/utils/schemas'
import { hourglassSubgraph } from '../../shared/utils/tree/hourglass'
import { citations, eventParticipants, events, families, mediaLinks, persons, shareLinks } from '../db/schema'
import type { Db } from '../utils/db'
import { appError } from '../utils/errors'
import { hiddenPersonName } from './labels'
import { getMedia } from './media'
import { getGraph, getPersonDetail, getPersonRow, iso, listPersons, summarize } from './people'

type ShareRow = typeof shareLinks.$inferSelect

/* ---------------------------------- links --------------------------------- */

export async function listShareLinks(db: Db, locale: Locale): Promise<ShareLink[]> {
  const rows = await db.select({ link: shareLinks, person: persons })
    .from(shareLinks)
    .innerJoin(persons, eq(persons.id, shareLinks.personId))
    .orderBy(desc(shareLinks.createdAt))
  return rows.map(({ link, person }) => ({ ...link, personName: displayName(person, locale), createdAt: iso(link.createdAt) }))
}

export async function createShareLink(db: Db, input: z.output<typeof shareLinkInputSchema>, locale: Locale, now = new Date()): Promise<ShareLink> {
  const person = await getPersonRow(db, input.personId)
  const [summary] = await summarize(db, [person])
  if (input.kind === 'person' && !input.includeLiving && countsAsLiving(summary!, now)) {
    throw appError(400, 'shareLivingPerson')
  }
  const isTree = input.kind === 'tree'
  const [row] = await db.insert(shareLinks).values({
    ...input,
    up: isTree ? input.up : null,
    down: isTree ? input.down : null,
    token: newShareToken()
  }).returning()
  return { ...row!, personName: displayName(person, locale), createdAt: iso(row!.createdAt) }
}

export async function deleteShareLink(db: Db, id: string): Promise<void> {
  await db.delete(shareLinks).where(eq(shareLinks.id, id))
}

export async function deleteAllShareLinks(db: Db): Promise<void> {
  await db.delete(shareLinks)
}

/* ------------------------------ what they show ----------------------------- */

/** What a link shows right now. The error is the same whether it never existed or was withdrawn. */
export async function getSharedView(db: Db, token: string, locale: Locale, now = new Date()): Promise<SharedView> {
  const [link] = await db.select().from(shareLinks).where(eq(shareLinks.token, token))
  if (!link) throw appError(404, 'shareLinkNotFound')
  return link.kind === 'tree' ? sharedTree(db, link, locale, now) : sharedPerson(db, link, locale, now)
}

/** A file for a share link, only if what the link shows includes it. */
export async function getSharedMedia(db: Db, token: string, mediaId: string, locale: Locale, now = new Date()): Promise<MediaItem> {
  const view = await getSharedView(db, token, locale, now)
  if (!mediaIdsIn(view).has(mediaId)) throw appError(404, 'mediaNotFound')
  return getMedia(db, mediaId, locale)
}

function mediaIdsIn(view: SharedView): Set<string | null> {
  if (view.kind === 'tree') return new Set(view.graph.persons.map(p => p.photoMediaId))
  const relatives = [...view.parentFamilies, ...view.families].flatMap(f => [f.partner1, f.partner2, ...f.children.map(c => c.person)])
  return new Set([...view.media.map(m => m.id), ...[view.person, ...relatives].map(p => p?.photoMediaId ?? null)])
}

async function sharedTree(db: Db, link: ShareRow, locale: Locale, now: Date): Promise<SharedTree> {
  const graph = await getGraph(db)
  const { hidden, summary } = await redaction(db, link, graph.persons, locale, now)
  const [up, down] = [link.up ?? 0, link.down ?? 0]
  const shown = hourglassSubgraph(graph, link.personId, { up, down })
  const person = shown.persons.find(p => p.id === link.personId)
  return {
    kind: 'tree',
    personId: link.personId,
    personName: hidden.has(link.personId) ? null : displayName(person, locale),
    up,
    down,
    graph: { persons: shown.persons.map(summary), families: shown.families }
  }
}

async function sharedPerson(db: Db, link: ShareRow, locale: Locale, now: Date): Promise<SharedPerson> {
  const { hidden, hiddenMedia, summary } = await redaction(db, link, await listPersons(db), locale, now)
  // Flagged as living after the link was made: there is nothing left to show.
  if (hidden.has(link.personId)) throw appError(404, 'shareLinkNotFound')

  const detail = await getPersonDetail(db, link.personId, locale)
  const note = (text: string | null) => (link.includeNotes ? text : null)
  const family = <T extends FamilyView>(f: T): T => ({
    ...f,
    notes: null,
    partner1: f.partner1 && summary(f.partner1),
    partner2: f.partner2 && summary(f.partner2),
    children: f.children.map(c => ({ ...c, person: summary(c.person) }))
  })

  const media = link.includeMedia ? detail.media.filter(m => !hiddenMedia.has(m.id)) : []
  // An event is about its principals, or its couple. Anyone else in it can just be left out.
  const shownEvents = detail.events.filter(e => !e.familyPartnerIds.some(id => hidden.has(id))
    && !e.participants.some(p => p.role === 'principal' && hidden.has(p.personId)))
  const eventIds = new Set(shownEvents.map(e => e.id))
  const familyIds = new Set(detail.families.filter(f => ![f.partner1, f.partner2].some(p => p && hidden.has(p.id))).map(f => f.id))
  const shownCitations = detail.citations.filter(c => c.eventId ? eventIds.has(c.eventId) : c.familyId ? familyIds.has(c.familyId) : true)

  return {
    kind: 'person',
    person: { ...summary(detail.person), notes: note(detail.person.notes) },
    names: detail.names.map(n => ({ ...n, note: note(n.note) })),
    parentFamilies: detail.parentFamilies.map(family),
    families: detail.families.map(family),
    events: shownEvents.map((e): EventView => ({
      ...e,
      // The page does not show these.
      notes: null,
      place: e.place && { ...e.place, latitude: null, longitude: null },
      participants: e.participants.filter(p => !hidden.has(p.personId)).map(p => ({ ...p, note: null })),
      citationCount: shownCitations.filter(c => c.eventId === e.id).length,
      mediaCount: media.filter(m => m.links.some(l => l.eventId === e.id)).length
    })),
    citations: shownCitations.map(c => ({ ...c, notes: note(c.notes) })),
    media: media.map(({ pathname: _pathname, ...m }) => ({
      ...m,
      // Built from the links, which are not sent: they name everything else the file is about.
      title: mediaTitle(m, locale),
      links: [],
      url: `/api/shared/${link.token}/media/${m.id}`
    }))
  }
}

/** Who and what a link hides, and how it shows a person. `people` is everyone in the tree. */
async function redaction(db: Db, link: ShareRow, people: PersonSummary[], locale: Locale, now: Date) {
  const hidden = new Set(link.includeLiving ? [] : people.filter(p => countsAsLiving(p, now)).map(p => p.id))
  const hiddenMedia = link.includeMedia && hidden.size ? await mediaAbout(db, hidden, people) : new Set<string>()

  const showsPhoto = (p: PersonSummary) => link.includeMedia && !!p.photoMediaId && !hiddenMedia.has(p.photoMediaId)

  /** Field by field, so that nothing else a caller's object carries gets out. */
  const summary = (p: PersonSummary): PersonSummary => hidden.has(p.id)
    ? {
        id: p.id,
        givenNames: hiddenPersonName(locale),
        surname1: '',
        surname2: '',
        nickname: null,
        sex: p.sex,
        living: true,
        photoMediaId: null,
        photoRegion: null,
        birth: null,
        death: null,
        occupation: null
      }
    : {
        id: p.id,
        givenNames: p.givenNames,
        surname1: p.surname1,
        surname2: p.surname2,
        nickname: p.nickname,
        sex: p.sex,
        living: p.living,
        photoMediaId: showsPhoto(p) ? p.photoMediaId : null,
        photoRegion: showsPhoto(p) ? p.photoRegion : null,
        birth: p.birth,
        death: p.death,
        occupation: p.occupation
      }
  return { hidden, hiddenMedia, summary }
}

/**
 * Files that may show or name any of `personIds`: their photos, and whatever is linked to them, to
 * a union of theirs, to an event they appear in, or to a citation of any of those.
 */
async function mediaAbout(db: Db, personIds: Set<string>, people: PersonSummary[]): Promise<Set<string>> {
  const [links, familyRows, eventRows, participantRows, citationRows] = await Promise.all([
    db.select().from(mediaLinks),
    db.select({ id: families.id, partner1Id: families.partner1Id, partner2Id: families.partner2Id }).from(families),
    db.select({ id: events.id, familyId: events.familyId }).from(events),
    db.select({ eventId: eventParticipants.eventId, personId: eventParticipants.personId }).from(eventParticipants),
    db.select({ id: citations.id, personId: citations.personId, eventId: citations.eventId, familyId: citations.familyId }).from(citations)
  ])
  const inSet = (set: Set<string>, id: string | null) => id !== null && set.has(id)
  const familyIds = new Set(familyRows.filter(f => inSet(personIds, f.partner1Id) || inSet(personIds, f.partner2Id)).map(f => f.id))
  const eventIds = new Set([
    ...eventRows.filter(e => inSet(familyIds, e.familyId)).map(e => e.id),
    ...participantRows.filter(p => personIds.has(p.personId)).map(p => p.eventId)
  ])
  const isAbout = (target: { personId: string | null, eventId: string | null, familyId: string | null }) =>
    inSet(personIds, target.personId) || inSet(eventIds, target.eventId) || inSet(familyIds, target.familyId)
  const citationIds = new Set(citationRows.filter(isAbout).map(c => c.id))
  return new Set([
    ...people.filter(p => personIds.has(p.id)).flatMap(p => (p.photoMediaId ? [p.photoMediaId] : [])),
    ...links.filter(l => isAbout(l) || inSet(citationIds, l.citationId)).map(l => l.mediaId)
  ])
}
