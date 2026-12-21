/**
 * Completeness of the tree for the home page: gathers the graph, the people with citations and the
 * skipped checks, and leaves the assessment to shared/utils/completeness.ts.
 */
import { and, eq, isNotNull } from 'drizzle-orm'
import { COMPLETENESS_CHECKS, type CompletenessCheck } from '../../shared/constants/domain'
import type { Completeness } from '../../shared/types/api'
import { assessCompleteness } from '../../shared/utils/completeness'
import type { Locale } from '../../shared/utils/locale'
import { citations, eventParticipants, events, families, skippedChecks } from '../db/schema'
import type { Db } from '../utils/db'
import { getGraph, getPersonRow } from './people'
import { getSettings } from './places'

const isCheck = (value: string): value is CompletenessCheck => (COMPLETENESS_CHECKS as readonly string[]).includes(value)

/** People with a citation about them, any event they take part in, or one of their unions. */
async function citedPersonIds(db: Db): Promise<Set<string>> {
  const [direct, viaEvents, viaFamilyEvents, viaFamilies] = await Promise.all([
    db.selectDistinct({ id: citations.personId }).from(citations).where(isNotNull(citations.personId)),
    db.selectDistinct({ id: eventParticipants.personId }).from(eventParticipants)
      .innerJoin(citations, eq(citations.eventId, eventParticipants.eventId)),
    db.selectDistinct({ a: families.partner1Id, b: families.partner2Id }).from(citations)
      .innerJoin(events, eq(events.id, citations.eventId))
      .innerJoin(families, eq(families.id, events.familyId)),
    db.selectDistinct({ a: families.partner1Id, b: families.partner2Id }).from(citations)
      .innerJoin(families, eq(families.id, citations.familyId))
  ])
  const ids = [
    ...direct.map(r => r.id),
    ...viaEvents.map(r => r.id),
    ...[...viaFamilyEvents, ...viaFamilies].flatMap(r => [r.a, r.b])
  ]
  return new Set(ids.filter((id): id is string => !!id))
}

/** Relation labels («abuela paterna») are written in `locale`. */
export async function getCompleteness(db: Db, locale: Locale, now = new Date()): Promise<Completeness> {
  const [graph, settings, skipped, cited] = await Promise.all([
    getGraph(db),
    getSettings(db),
    db.select().from(skippedChecks),
    citedPersonIds(db)
  ])
  return assessCompleteness({
    graph,
    citedPersonIds: cited,
    // Rows for checks that no longer exist are ignored rather than failing.
    skipped: skipped.flatMap(s => (isCheck(s.check) ? [{ personId: s.personId, check: s.check }] : [])),
    homePersonId: settings.homePersonId,
    currentYear: now.getFullYear(),
    locale
  })
}

export async function skipCheck(db: Db, personId: string, check: CompletenessCheck): Promise<void> {
  await getPersonRow(db, personId)
  await db.insert(skippedChecks).values({ personId, check }).onConflictDoNothing()
}

export async function restoreCheck(db: Db, personId: string, check: CompletenessCheck): Promise<void> {
  await db.delete(skippedChecks).where(and(eq(skippedChecks.personId, personId), eq(skippedChecks.check, check)))
}
