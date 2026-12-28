/**
 * Consistency warnings for the home page and people's pages: gathers the graph, the events and the
 * dismissed warnings, and leaves the assessment to shared/utils/consistency.ts.
 */
import { and, asc, eq } from 'drizzle-orm'
import { CONSISTENCY_CHECKS, type ConsistencyCheck } from '../../shared/constants/domain'
import type { Consistency } from '../../shared/types/api'
import { assessConsistency, type ConsistencyEvent, type DismissedWarning } from '../../shared/utils/consistency'
import { dismissedWarnings, eventParticipants, events } from '../db/schema'
import type { Db } from '../utils/db'
import { getGraph, getPersonRow } from './people'
import { getSettings } from './places'

const isCheck = (value: string): value is ConsistencyCheck => (CONSISTENCY_CHECKS as readonly string[]).includes(value)

async function listEventFacts(db: Db): Promise<ConsistencyEvent[]> {
  const [rows, participants] = await Promise.all([
    db.select({ id: events.id, type: events.type, date: events.date, familyId: events.familyId })
      .from(events).orderBy(asc(events.createdAt)),
    db.select({ eventId: eventParticipants.eventId, personId: eventParticipants.personId, role: eventParticipants.role })
      .from(eventParticipants)
  ])
  const byEvent = new Map<string, ConsistencyEvent['participants']>(rows.map(e => [e.id, []]))
  for (const { eventId, personId, role } of participants) byEvent.get(eventId)?.push({ personId, role })
  return rows.map(e => ({ ...e, participants: byEvent.get(e.id)! }))
}

export async function getConsistency(db: Db, now = new Date()): Promise<Consistency> {
  const [graph, facts, settings, dismissed] = await Promise.all([
    getGraph(db),
    listEventFacts(db),
    getSettings(db),
    db.select().from(dismissedWarnings)
  ])
  return assessConsistency({
    graph,
    events: facts,
    // Rows for checks that no longer exist are ignored rather than failing.
    dismissed: dismissed.flatMap(({ personId, check, subjectId }) => (isCheck(check) ? [{ personId, check, subjectId }] : [])),
    homePersonId: settings.homePersonId,
    now
  })
}

export async function dismissWarning(db: Db, warning: DismissedWarning): Promise<void> {
  await getPersonRow(db, warning.personId)
  await db.insert(dismissedWarnings).values(warning).onConflictDoNothing()
}

export async function restoreWarning(db: Db, { personId, check, subjectId }: DismissedWarning): Promise<void> {
  await db.delete(dismissedWarnings).where(and(
    eq(dismissedWarnings.personId, personId),
    eq(dismissedWarnings.check, check),
    eq(dismissedWarnings.subjectId, subjectId)
  ))
}
