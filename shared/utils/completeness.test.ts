import { describe, expect, it } from 'vitest'
import type { PersonSummary } from '../types/api'
import { assessCompleteness, completenessPercent, personChecks } from './completeness'
import { buildIndex } from './tree/graph'
import { family, graph, person } from './tree/test-graph'

function withVitals(p: PersonSummary, extra: Partial<PersonSummary> = {}): PersonSummary {
  return { ...p, ...extra }
}

const born = (year: number, placeName: string | null = null) => ({
  type: 'birth' as const,
  date: { qualifier: 'exact' as const, start: { year } },
  placeName
})

/**
 *   dad ─┬─ mom        aunt (no parents, not an ancestor)
 *        me (living, complete)
 *        kid (living, 2020)
 */
function sample() {
  return graph(
    [
      withVitals(person('me', 'male'), { living: true, birth: born(1980, 'Astorga'), occupation: 'Ingeniero' }),
      withVitals(person('dad', 'male'), { birth: born(1950) }),
      person('mom', 'female'),
      withVitals(person('kid', 'female'), { living: true, birth: born(2020, 'León') }),
      person('aunt', 'female')
    ],
    [
      family('f-parents', 'dad', 'mom', ['me']),
      family('f-me', 'me', null, ['kid'])
    ]
  )
}

const base = { citedPersonIds: new Set(['me']), skipped: [], homePersonId: 'me', currentYear: 2026, locale: 'es' as const }

describe('personChecks', () => {
  it('skips death for the living and occupation for children', () => {
    const g = sample()
    const index = buildIndex(g)
    expect(personChecks(index.persons.get('me')!, index, new Set(['me']), 2026)).toEqual({
      birth: 'done', birthPlace: 'done', father: 'done', mother: 'done',
      death: 'n/a', deathPlace: 'n/a', occupation: 'done', source: 'done'
    })
    const kid = personChecks(index.persons.get('kid')!, index, new Set(), 2026)
    expect(kid.occupation).toBe('n/a')
    expect(kid.death).toBe('n/a')
    expect(kid.mother).toBe('missing')
  })

  it('needs a date for birth and death, not just the event', () => {
    const g = graph([withVitals(person('x'), { birth: { type: 'baptism', date: null, placeName: 'Astorga' } })], [])
    const index = buildIndex(g)
    const checks = personChecks(index.persons.get('x')!, index, new Set(), 2026)
    expect(checks.birth).toBe('missing')
    expect(checks.birthPlace).toBe('done')
  })
})

describe('assessCompleteness', () => {
  it('counts met and pending checks over the whole tree', () => {
    const result = assessCompleteness({ ...base, graph: sample() })
    // me 6/6 (alive), dad 1/8, mom 0/8, kid 3/5 (alive, a child; father known), aunt 0/8
    const dad = result.persons.find(p => p.person.id === 'dad')!
    expect(dad.done).toBe(1)
    expect(dad.total).toBe(8)
    expect(dad.pending).toEqual(['birthPlace', 'father', 'mother', 'death', 'deathPlace', 'occupation', 'source'])
    expect(result.persons.some(p => p.person.id === 'me')).toBe(false)
    expect(result.done).toBe(6 + 1 + 0 + 3 + 0)
    expect(result.total).toBe(6 + 8 + 8 + 5 + 8)
  })

  it('puts the home person and their ancestors first, named by kinship', () => {
    const result = assessCompleteness({ ...base, citedPersonIds: new Set(), graph: sample() })
    expect(result.persons.map(p => [p.person.id, p.relation])).toEqual([
      ['me', 'persona raíz'],
      ['dad', 'padre'],
      ['mom', 'madre'],
      ['aunt', null],
      ['kid', null]
    ])
  })

  it('leaves skipped checks out of the total and lists them apart', () => {
    const skipped = [{ personId: 'mom', check: 'death' as const }, { personId: 'mom', check: 'father' as const }]
    const before = assessCompleteness({ ...base, graph: sample() })
    const after = assessCompleteness({ ...base, skipped, graph: sample() })
    expect(after.total).toBe(before.total - 2)
    expect(after.done).toBe(before.done)
    expect(after.persons.find(p => p.person.id === 'mom')!.pending).not.toContain('death')
    expect(after.skipped.map(s => [s.person.id, s.check])).toEqual([['mom', 'father'], ['mom', 'death']])
  })

  it('counts a skipped check as done once the data exists', () => {
    const skipped = [{ personId: 'me', check: 'occupation' as const }]
    const result = assessCompleteness({ ...base, skipped, graph: sample() })
    expect(result.skipped).toEqual([])
    expect(result.done).toBe(assessCompleteness({ ...base, graph: sample() }).done)
  })

  it('orders by name when there is no home person', () => {
    const result = assessCompleteness({ ...base, homePersonId: null, graph: sample() })
    expect(result.persons.map(p => p.person.id)).toEqual(['aunt', 'dad', 'kid', 'mom'])
    expect(result.persons.every(p => p.relation === null)).toBe(true)
  })
})

describe('completenessPercent', () => {
  it('rounds down and treats an empty tree as complete', () => {
    expect(completenessPercent(199, 200)).toBe(99)
    expect(completenessPercent(1, 3)).toBe(33)
    expect(completenessPercent(0, 0)).toBe(100)
  })
})
