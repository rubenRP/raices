/**
 * What is still missing about each person (birth, parents, occupation, a source…), how complete
 * the tree is overall, and in which order to suggest filling the gaps. Pure, so the server only
 * gathers the data and tests need no database.
 *
 * A skipped check (the user does not know it or will not research it) no longer counts towards
 * the total, so the tree can reach 100 %. If the data turns up later anyway, it counts as done.
 */
import { COMPLETENESS_CHECKS, type CompletenessCheck } from '../constants/domain'
import type { Completeness, Graph, PersonCompleteness, PersonSummary } from '../types/api'
import { fuzzyDateYear } from './dates'
import type { Locale } from './locale'
import { compareByName } from './names'
import { ahnentafel, buildIndex, parentsOf, type TreeIndex } from './tree/graph'
import { ancestorLabel } from './tree/view'

/** People younger than this, and alive, are not expected to have an occupation. */
const WORKING_AGE = 16
/** How far up the home person's ancestors are ranked first and named by kinship. */
const RANKED_GENERATIONS = 12

export interface CompletenessInput {
  graph: Graph
  /** People with at least one citation about them, their events or their unions. */
  citedPersonIds: ReadonlySet<string>
  skipped: ReadonlyArray<{ personId: string, check: CompletenessCheck }>
  homePersonId: string | null
  currentYear: number
  /** Language of the relation labels («abuela paterna» / "paternal grandmother"). */
  locale: Locale
}

type CheckState = 'done' | 'missing' | 'n/a'

/** The state of every check for one person. */
export function personChecks(
  person: PersonSummary,
  index: TreeIndex,
  cited: ReadonlySet<string>,
  currentYear: number
): Record<CompletenessCheck, CheckState> {
  const state = (met: boolean): CheckState => (met ? 'done' : 'missing')
  const parents = parentsOf(index, person.id)
  const birthYear = person.birth?.date ? fuzzyDateYear(person.birth.date) : null
  const child = person.living && birthYear !== null && currentYear - birthYear < WORKING_AGE
  return {
    birth: state(!!person.birth?.date),
    birthPlace: state(!!person.birth?.placeName),
    father: state(!!parents.fatherId),
    mother: state(!!parents.motherId),
    death: person.living ? 'n/a' : state(!!person.death?.date),
    deathPlace: person.living ? 'n/a' : state(!!person.death?.placeName),
    occupation: child ? 'n/a' : state(!!person.occupation),
    source: state(cited.has(person.id))
  }
}

const ROOT_PERSON: Record<Locale, string> = { es: 'persona raíz', en: 'root person' }

export function assessCompleteness(input: CompletenessInput): Completeness {
  const index = buildIndex(input.graph)
  const skipped = new Map<string, Set<CompletenessCheck>>()
  for (const s of input.skipped) {
    const set = skipped.get(s.personId) ?? new Set()
    set.add(s.check)
    skipped.set(s.personId, set)
  }

  // The home person and their ancestors come first, closest generation first.
  const rank = new Map<string, number>()
  const relation = new Map<string, string>()
  if (input.homePersonId) {
    const { slots } = ahnentafel(index, input.homePersonId, RANKED_GENERATIONS, { expandRepeats: false })
    for (const [n, personId] of [...slots].sort((a, b) => a[0] - b[0])) {
      if (rank.has(personId)) continue
      rank.set(personId, n)
      relation.set(personId, n === 1 ? ROOT_PERSON[input.locale] : ancestorLabel(n, index.persons.get(personId)!.sex, input.locale))
    }
  }

  let done = 0
  let total = 0
  const persons: PersonCompleteness[] = []
  const skippedList: Completeness['skipped'] = []
  for (const person of index.persons.values()) {
    const states = personChecks(person, index, input.citedPersonIds, input.currentYear)
    const skips = skipped.get(person.id)
    const entry: PersonCompleteness = { person, relation: relation.get(person.id) ?? null, done: 0, total: 0, pending: [] }
    for (const check of COMPLETENESS_CHECKS) {
      const state = states[check]
      if (state === 'n/a') continue
      if (state === 'done') {
        entry.done++
        entry.total++
      } else if (skips?.has(check)) {
        skippedList.push({ person, check })
      } else {
        entry.total++
        entry.pending.push(check)
      }
    }
    done += entry.done
    total += entry.total
    if (entry.pending.length) persons.push(entry)
  }

  const order = (p: PersonSummary) => rank.get(p.id) ?? Number.POSITIVE_INFINITY
  persons.sort((a, b) => order(a.person) - order(b.person) || compareByName(a.person, b.person))
  skippedList.sort((a, b) => order(a.person) - order(b.person) || compareByName(a.person, b.person)
    || COMPLETENESS_CHECKS.indexOf(a.check) - COMPLETENESS_CHECKS.indexOf(b.check))
  return { done, total, persons, skipped: skippedList }
}

/** Whole percentage, rounded down so 100 % means nothing is left. 100 when nothing applies. */
export function completenessPercent(done: number, total: number): number {
  return total === 0 ? 100 : Math.floor((done / total) * 100)
}
