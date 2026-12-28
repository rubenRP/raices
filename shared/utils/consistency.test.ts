import { describe, expect, it } from 'vitest'
import type { EventType, ParticipantRole, Sex } from '../constants/domain'
import type { GraphFamily, PersonSummary } from '../types/api'
import { assessConsistency, warningSubject, type ConsistencyEvent, type DismissedWarning } from './consistency'
import { parseFuzzyDate } from './dates'
import { family, graph, person } from './tree/test-graph'

/** An event with its date as typed in the app, about `who` or with other roles. */
function event(type: EventType, date: string | null, who: string | Array<[string, ParticipantRole]>, familyId: string | null = null): ConsistencyEvent {
  const participants = typeof who === 'string' ? [[who, 'principal'] as const] : who
  return {
    id: `${type}-${participants.map(([id]) => id).join('-') || familyId}`,
    type,
    date: parseFuzzyDate(date),
    familyId,
    participants: participants.map(([personId, role]) => ({ personId, role }))
  }
}

function assess(events: ConsistencyEvent[], people: PersonSummary[] = [person('ana', 'female')], families: GraphFamily[] = [], dismissed: DismissedWarning[] = [], homePersonId: string | null = null) {
  return assessConsistency({ graph: graph(people, families), events, dismissed, homePersonId, now: new Date(2026, 11, 28) })
}

/** «person: check» of every warning, or with the subject when it is another person. */
function warnings(...args: Parameters<typeof assess>): string[] {
  return assess(...args).warnings.map(w => [w.person.id, w.check, w.other?.id].filter(Boolean).join(' '))
}

describe('the facts of one person', () => {
  it('are fine in the usual order, on the same day or without dates', () => {
    expect(warnings([
      event('birth', '2 feb 1810', 'ana'), event('baptism', '2 feb 1810', 'ana'), event('residence', '1840', 'ana'),
      event('occupation', null, 'ana'), event('death', '8 jun 1872', 'ana'), event('burial', '8 jun 1872', 'ana')
    ])).toEqual([])
  })

  it('cannot come before the birth', () => {
    const { warnings: [warning] } = assess([event('birth', '3 mar 1880', 'ana'), event('baptism', '1 mar 1880', 'ana')])
    expect(warning).toMatchObject({ check: 'beforeBirth', event: { type: 'baptism' }, against: { type: 'birth' }, other: null })
  })

  it('cannot come after the death, but for the burial and the will', () => {
    expect(warnings([event('death', '1870', 'ana'), event('census', '1875', 'ana'), event('burial', '1871', 'ana'), event('will', '1872', 'ana')]))
      .toEqual(['ana afterDeath'])
  })

  it('cannot have the burial before the death', () => {
    expect(warnings([event('death', '5 may 1870', 'ana'), event('burial', '4 may 1870', 'ana')])).toEqual(['ana burialBeforeDeath'])
  })

  it('give a single warning when the death comes before the birth', () => {
    const found = assess([event('birth', '1980', 'ana'), event('residence', '1920', 'ana'), event('death', '1950', 'ana')]).warnings
    expect(found).toHaveLength(1)
    expect(found[0]).toMatchObject({ check: 'beforeBirth', event: { type: 'death' } })
  })

  it('cannot be in the future', () => {
    expect(warnings([event('residence', '2062', 'ana')])).toEqual(['ana futureDate'])
    expect(warnings([event('residence', '2026', 'ana'), event('census', '28 dic 2026', 'ana')])).toEqual([])
  })

  it('include the weddings of the couple', () => {
    const people = [person('ana', 'female'), person('leo', 'male')]
    const events = [event('birth', '1880', 'ana'), event('birth', '1860', 'leo'), event('marriage', '1890', [], 'f')]
    const { warnings: [warning, ...rest] } = assess(events, people, [family('f', 'leo', 'ana')])
    expect(warning).toMatchObject({ person: { id: 'ana' }, check: 'marriedTooYoung', age: 10 })
    expect(rest).toEqual([])
  })

  it('include being a godparent or a witness, but not a parent who had died', () => {
    const dead = event('death', '1880', 'ana')
    const child = person('eva')
    const baptism = (role: ParticipantRole) => event('baptism', '1890', [['eva', 'principal'], ['ana', role]])
    expect(warnings([dead, baptism('godparent')], [person('ana'), child])).toEqual(['ana afterDeath'])
    expect(warnings([dead, baptism('witness')], [person('ana'), child])).toEqual(['ana afterDeath'])
    expect(warnings([dead, baptism('mother')], [person('ana'), child])).toEqual([])
  })

  it('make a life too long, or someone living with a death on record', () => {
    expect(assess([event('birth', '1800', 'ana'), event('death', '1920', 'ana')]).warnings).toMatchObject([{ check: 'diedTooOld', age: 119 }])
    const living = [{ ...person('ana'), living: true }]
    expect(warnings([event('death', null, 'ana')], living)).toEqual(['ana livingWithDeath'])
    expect(assess([event('birth', '1900', 'ana')], living).warnings).toMatchObject([{ check: 'livingTooOld', age: 125 }])
    expect(warnings([event('birth', '1930', 'ana')], living)).toEqual([])
  })
})

describe('vague dates', () => {
  it('warn only when no day of theirs fits', () => {
    const clash = (birth: string, death: string) => warnings([event('birth', birth, 'ana'), event('death', death, 'ana')]).length > 0
    expect(clash('1750', '1750')).toBe(false)
    expect(clash('mar 1750', 'feb 1750')).toBe(true)
    expect(clash('hacia 1750', '1746')).toBe(false)
    expect(clash('hacia 1750', '1740')).toBe(true)
    expect(clash('antes de 1750', '1700')).toBe(false)
    expect(clash('después de 1750', '1749')).toBe(true)
    expect(clash('entre 1750 y 1760', '1755')).toBe(false)
    expect(clash('entre 1750 y 1760', '1749')).toBe(true)
    expect(clash('1750', 'antes de 1750')).toBe(false)
    expect(clash('1750', 'antes de 1745')).toBe(true)
  })

  it('allow for a late baptism or burial when it stands for the birth or the death', () => {
    expect(warnings([event('baptism', '1 may 1880', 'ana'), event('residence', '1879', 'ana')])).toEqual([])
    expect(warnings([event('baptism', '1 may 1880', 'ana'), event('residence', '1878', 'ana')])).toEqual(['ana beforeBirth'])
  })
})

describe('parents and children', () => {
  /** The warnings about one parent, given their dates and those of a child. */
  function parent(sex: Sex, own: ConsistencyEvent[], born: string, relation: 'biological' | 'adopted' = 'biological', birthType: 'birth' | 'baptism' = 'birth') {
    return assess(
      [...own, event(birthType, born, 'kid')],
      [person('par', sex), person('kid', 'male')],
      [family('f', 'par', null, [['kid', relation]])]
    ).warnings.map(w => [w.check, w.age])
  }

  it('need a parent of a likely age', () => {
    const mother = (birth: string, child: string) => parent('female', [event('birth', birth, 'par')], child)
    expect(mother('1880', '1888')).toEqual([['parentTooYoung', 8]])
    expect(mother('1880', '1893')).toEqual([])
    expect(mother('1880', '1936')).toEqual([])
    expect(mother('1880', '1938')).toEqual([['parentTooOld', 57]])
    expect(mother('1880', '1875')).toEqual([['bornAfterChild', null]])
    expect(parent('male', [event('birth', '1880', 'par')], '1950')).toEqual([])
    expect(parent('male', [event('birth', '1880', 'par')], '1970')).toEqual([['parentTooOld', 89]])
  })

  it('need the mother alive, and the father alive nine months before', () => {
    const dead = [event('death', '10 ene 1890', 'par')]
    expect(parent('female', dead, '10 ene 1890')).toEqual([])
    expect(parent('female', dead, '11 ene 1890')).toEqual([['childAfterDeath', null]])
    expect(parent('male', dead, '9 oct 1890')).toEqual([])
    expect(parent('male', dead, '1 dic 1890')).toEqual([['childAfterDeath', null]])
    expect(parent('female', dead, '1 feb 1890', 'biological', 'baptism')).toEqual([])
  })

  it('do not apply to adoption', () => {
    expect(parent('female', [event('birth', '1880', 'par'), event('death', '1885', 'par')], '1888', 'adopted')).toEqual([])
  })

  it('need time between births of the same mother, except for twins', () => {
    const siblings = (first: string, second: string) => warnings(
      [event('birth', first, 'one'), event('birth', second, 'two')],
      [person('mum', 'female'), person('one'), person('two')],
      [family('f', null, 'mum', ['one', 'two'])]
    )
    expect(siblings('1 ene 1880', '1 jun 1880')).toEqual(['two siblingsTooClose one'])
    expect(siblings('1 jun 1880', '1 ene 1880')).toEqual(['one siblingsTooClose two'])
    expect(siblings('28 feb 1880', '1 mar 1880')).toEqual([])
    expect(siblings('1 ene 1880', '1 oct 1880')).toEqual([])
    expect(siblings('1880', '1880')).toEqual([])
    expect(siblings('1880', '1881')).toEqual([])
  })
})

describe('the list', () => {
  const people = [person('ana', 'female'), person('bea', 'female'), person('zoe', 'female')]
  const events = people.flatMap(p => [event('birth', '1900', p.id), event('baptism', '1890', p.id)])
  const families = [family('f', null, 'zoe', ['bea'])]

  it('puts the home person and their ancestors first, then goes by name', () => {
    expect(assess(events, people, families).warnings.map(w => w.person.id)).toEqual(['ana', 'bea', 'zoe', 'zoe'])
    expect(assess(events, people, families, [], 'bea').warnings.map(w => w.person.id)).toEqual(['bea', 'zoe', 'zoe', 'ana'])
  })

  it('keeps the dismissed ones apart, and only while they still apply', () => {
    const [warning] = assess(events, people).warnings
    const dismissed = [
      { personId: 'ana', check: warning!.check, subjectId: warningSubject(warning!) },
      { personId: 'bea', check: 'diedTooOld' as const, subjectId: 'gone' }
    ]
    const after = assess(events, people, [], dismissed)
    expect(after.warnings.map(w => w.person.id)).toEqual(['bea', 'zoe'])
    expect(after.dismissed.map(w => w.person.id)).toEqual(['ana'])
  })
})
