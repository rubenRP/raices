/**
 * Facts that contradict each other (a baptism before the birth) or are very unlikely (a mother of
 * eight). Pure, so the server only gathers the data and tests need no database.
 *
 * Dates in old records are vague, so each one is read as the span of days it may stand for, and
 * there is a warning only when no day of one span fits with any day of the other.
 */
import { CONSISTENCY_CHECKS, type ConsistencyCheck, type EventType, type ParticipantRole } from '../constants/domain'
import type { Consistency, ConsistencyWarning, Graph, PersonSummary } from '../types/api'
import type { DatePart, FuzzyDate } from './dates'
import { compareByName } from './names'
import { buildIndex, homeLine } from './tree/graph'

/** Days are counted in months of 31, so that whole months and years compare exactly. */
const MONTH = 31
const YEAR = 12 * MONTH

/** How far off "about", "estimated" and "calculated" dates may be: ages in old records are rounded. */
const APPROXIMATE = 5 * YEAR
/** With only a baptism on record, the birth may be up to this much earlier. */
const BIRTH_TO_BAPTISM = YEAR
/** With only a burial on record, the death may be up to this much earlier. */
const DEATH_TO_BURIAL = MONTH
/** A father can die this long before the birth. */
const POSTHUMOUS = 10 * MONTH
/** Two births closer than this cannot be of the same mother, unless they are twins. */
const BETWEEN_BIRTHS = 8 * MONTH
const TWINS = 7

const MAX_AGE = 110
const MIN_MARRIAGE_AGE = 12
const PARENT_AGE = { mother: { min: 13, max: 55 }, father: { min: 14, max: 85 } }

/** Events that can be dated after the person's death. */
const AFTER_DEATH: ReadonlySet<EventType> = new Set(['burial', 'will', 'other'])
/** Roles of someone who was there. The records of a child also name parents who had died. */
const PRESENT: ReadonlySet<ParticipantRole> = new Set(['principal', 'godparent', 'witness', 'officiant', 'informant'])

export interface ConsistencyEvent {
  id: string
  type: EventType
  date: FuzzyDate | null
  familyId: string | null
  participants: Array<{ personId: string, role: ParticipantRole }>
}

export interface DismissedWarning {
  personId: string
  check: ConsistencyCheck
  subjectId: string
}

export interface ConsistencyInput {
  graph: Graph
  events: readonly ConsistencyEvent[]
  dismissed: readonly DismissedWarning[]
  homePersonId: string | null
  now: Date
}

type Fact = ConsistencyWarning['event']
type DatedFact = Fact & { date: FuzzyDate }
/** The first and the last day a date may stand for. */
interface Span { from: number, to: number }
interface Vital { fact: DatedFact, span: Span }
interface Life { facts: Fact[], birth: Vital | null, death: Vital | null }

function firstDay({ year, month = 1, day = 1 }: DatePart): number {
  return year * YEAR + (month - 1) * MONTH + day - 1
}

function lastDay({ year, month = 12, day = MONTH }: DatePart): number {
  return firstDay({ year, month, day })
}

function spanOf(date: FuzzyDate): Span {
  const from = firstDay(date.start)
  const to = lastDay(date.start)
  switch (date.qualifier) {
    case 'exact': return { from, to }
    case 'between': return { from, to: lastDay(date.end ?? date.start) }
    case 'before': return { from: Number.NEGATIVE_INFINITY, to: from }
    case 'after': return { from: to, to: Number.POSITIVE_INFINITY }
    default: return { from: from - APPROXIMATE, to: to + APPROXIMATE }
  }
}

const years = (days: number) => Math.floor(days / YEAR)
const isDated = (fact: Fact): fact is DatedFact => !!fact.date

/** The date of `type`, or else the one of `fallback`, which may come up to `delay` later. */
function vital(facts: readonly Fact[], type: EventType, fallback: EventType, delay: number): Vital | null {
  const own = facts.filter(isDated).filter(f => f.role === 'principal')
  const fact = own.find(f => f.type === type)
  if (fact) return { fact, span: spanOf(fact.date) }
  const later = own.find(f => f.type === fallback)
  if (!later) return null
  const { from, to } = spanOf(later.date)
  return { fact: later, span: { from: from - delay, to } }
}

/** What identifies a warning among those of its check and person: the other person, or the event. */
export function warningSubject(warning: Pick<ConsistencyWarning, 'other' | 'event'>): string {
  return warning.other?.id ?? warning.event.id
}

export function warningKey({ personId, check, subjectId }: DismissedWarning): string {
  return `${personId}:${check}:${subjectId}`
}

export function assessConsistency(input: ConsistencyInput): Consistency {
  const index = buildIndex(input.graph)
  const lives = livesOf(input)
  const today = firstDay({ year: input.now.getFullYear(), month: input.now.getMonth() + 1, day: input.now.getDate() })

  const found = new Map<string, ConsistencyWarning>()
  const warn = (check: ConsistencyCheck, person: PersonSummary, event: Fact, rest: Partial<Pick<ConsistencyWarning, 'against' | 'other' | 'age'>> = {}) => {
    const warning = { check, person, event, against: null, other: null, age: null, ...rest }
    // Someone can be a child of the same parent through two families.
    found.set(warningKey({ personId: person.id, check, subjectId: warningSubject(warning) }), warning)
  }

  for (const person of index.persons.values()) checkLife(person, lives.get(person.id)!, today, warn)

  /** Biological children of each woman. */
  const births = new Map<string, Array<{ child: PersonSummary, birth: Vital }>>()
  for (const family of index.families.values()) {
    for (const { childId, relation } of family.children) {
      const child = index.persons.get(childId)
      const birth = lives.get(childId)?.birth
      if (!child || !birth || relation !== 'biological') continue
      for (const parentId of [family.partner1Id, family.partner2Id]) {
        const parent = parentId ? index.persons.get(parentId) : undefined
        if (!parent) continue
        checkParent(parent, lives.get(parent.id)!, child, birth, warn)
        if (parent.sex === 'female') births.set(parent.id, [...births.get(parent.id) ?? [], { child, birth }])
      }
    }
  }
  for (const children of births.values()) checkSiblings(children, warn)

  const rank = homeLine(index, input.homePersonId)
  const order = (p: PersonSummary) => rank.get(p.id) ?? Number.MAX_SAFE_INTEGER
  const all = [...found].sort(([, a], [, b]) => order(a.person) - order(b.person)
    || compareByName(a.person, b.person)
    || a.person.id.localeCompare(b.person.id)
    || CONSISTENCY_CHECKS.indexOf(a.check) - CONSISTENCY_CHECKS.indexOf(b.check))
  const dismissed = new Set(input.dismissed.map(warningKey))
  return {
    warnings: all.filter(([key]) => !dismissed.has(key)).map(([, warning]) => warning),
    dismissed: all.filter(([key]) => dismissed.has(key)).map(([, warning]) => warning)
  }
}

type Warn = (check: ConsistencyCheck, person: PersonSummary, event: Fact, rest?: Partial<Pick<ConsistencyWarning, 'against' | 'other' | 'age'>>) => void

/** Everything each person took part in, once per event, with their birth and death. */
function livesOf({ graph, events }: ConsistencyInput): Map<string, Life> {
  const factsOf = new Map<string, Fact[]>(graph.persons.map(p => [p.id, []]))
  const families = new Map(graph.families.map(f => [f.id, f]))
  for (const { id, type, date, familyId, participants } of events) {
    const family = familyId ? families.get(familyId) : undefined
    const roles = new Map<string, ParticipantRole>()
    for (const { personId, role } of participants) {
      if (roles.get(personId) !== 'principal') roles.set(personId, role)
    }
    for (const partner of [family?.partner1Id, family?.partner2Id]) {
      if (partner) roles.set(partner, 'principal')
    }
    for (const [personId, role] of roles) factsOf.get(personId)?.push({ id, type, date, role })
  }
  return new Map([...factsOf].map(([personId, facts]) => [personId, {
    facts,
    birth: vital(facts, 'birth', 'baptism', BIRTH_TO_BAPTISM),
    death: vital(facts, 'death', 'burial', DEATH_TO_BURIAL)
  }]))
}

/** The facts of one person against their birth, their death and today. */
function checkLife(person: PersonSummary, { facts, birth, death }: Life, today: number, warn: Warn) {
  if (person.living) {
    const died = facts.find(f => f.role === 'principal' && (f.type === 'death' || f.type === 'burial'))
    if (died) warn('livingWithDeath', person, died)
    else if (birth && years(today - birth.span.to) > MAX_AGE) warn('livingTooOld', person, birth.fact, { age: years(today - birth.span.to) })
  }

  if (birth && death) {
    if (death.span.to < birth.span.from) {
      // One of the two is wrong, and every other fact would clash with it: this says it all.
      warn('beforeBirth', person, death.fact, { against: birth.fact })
      return
    }
    const age = years(death.span.from - birth.span.to)
    if (age > MAX_AGE) warn('diedTooOld', person, death.fact, { against: birth.fact, age })
  }

  for (const fact of facts.filter(isDated)) {
    if (fact.role === 'other') continue
    const span = spanOf(fact.date)
    if (fact.role === 'principal' && span.from > today) {
      warn('futureDate', person, fact)
      continue
    }
    if (birth && fact.id !== birth.fact.id && span.to < birth.span.from) {
      warn('beforeBirth', person, fact, { against: birth.fact })
      continue
    }
    if (death && fact.id !== death.fact.id) {
      if (span.from > death.span.to && PRESENT.has(fact.role) && !(fact.role === 'principal' && AFTER_DEATH.has(fact.type))) {
        warn('afterDeath', person, fact, { against: death.fact })
      } else if (fact.type === 'burial' && fact.role === 'principal' && span.to < death.span.from) {
        warn('burialBeforeDeath', person, fact, { against: death.fact })
      }
    }
    if (birth && fact.type === 'marriage' && fact.role === 'principal') {
      const age = years(span.to - birth.span.from)
      if (age < MIN_MARRIAGE_AGE) warn('marriedTooYoung', person, fact, { against: birth.fact, age })
    }
  }
}

/** The birth of a biological child against the life of one parent. */
function checkParent(parent: PersonSummary, { birth, death }: Life, child: PersonSummary, born: Vital, warn: Warn) {
  const rest = { against: born.fact, other: child }
  if (birth) {
    const limits = parent.sex === 'female' ? PARENT_AGE.mother : PARENT_AGE.father
    const most = born.span.to - birth.span.from
    const least = born.span.from - birth.span.to
    if (most < 0) {
      warn('bornAfterChild', parent, birth.fact, rest)
      return
    }
    if (years(most) < limits.min) warn('parentTooYoung', parent, birth.fact, { ...rest, age: years(most) })
    else if (years(least) > limits.max) warn('parentTooOld', parent, birth.fact, { ...rest, age: years(least) })
  }
  if (death && born.span.from > death.span.to + (parent.sex === 'female' ? 0 : POSTHUMOUS)) {
    warn('childAfterDeath', parent, death.fact, rest)
  }
}

/** Each birth of a mother against the one before. */
function checkSiblings(children: Array<{ child: PersonSummary, birth: Vital }>, warn: Warn) {
  const sorted = [...children].sort((a, b) => a.birth.span.from - b.birth.span.from)
  for (const [i, { child, birth }] of sorted.entries()) {
    const older = sorted[i - 1]
    if (!older || older.child.id === child.id) continue
    if (birth.span.from - older.birth.span.to > TWINS && birth.span.to - older.birth.span.from < BETWEEN_BIRTHS) {
      warn('siblingsTooClose', child, birth.fact, { against: older.birth.fact, other: older.child })
    }
  }
}
