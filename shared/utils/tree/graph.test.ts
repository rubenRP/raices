import { describe, expect, it } from 'vitest'
import {
  ahnentafel,
  allAncestors,
  allDescendants,
  buildIndex,
  childrenOf,
  descendants,
  familyParents,
  generationOf,
  parentsOf
} from './graph'
import { collapseGraph, family, graph, person } from './test-graph'

describe('parentsOf', () => {
  it('prefers the biological family and reads father/mother from sex', () => {
    const index = buildIndex(graph(
      [person('c'), person('m', 'female'), person('f', 'male'), person('a', 'male')],
      [family('adoptive', 'a', null, [['c', 'adopted']]), family('bio', 'm', 'f', ['c'])]
    ))
    expect(parentsOf(index, 'c')).toMatchObject({ fatherId: 'f', motherId: 'm', relation: 'biological' })
  })

  it('falls back to the first family and partner order', () => {
    const index = buildIndex(graph(
      [person('c'), person('p1'), person('p2')],
      [family('fam', 'p1', 'p2', [['c', 'foster']])]
    ))
    expect(parentsOf(index, 'c')).toMatchObject({ fatherId: 'p1', motherId: 'p2', relation: 'foster' })
  })

  it('puts a lone woman in the mother slot and keeps same-sex couples in order', () => {
    const index = buildIndex(graph(
      [person('w', 'female'), person('a', 'female'), person('b', 'female')],
      [family('single', 'w', null), family('same', 'a', 'b')]
    ))
    expect(familyParents(index, index.families.get('single')!)).toEqual({ fatherId: null, motherId: 'w' })
    expect(familyParents(index, index.families.get('same')!)).toEqual({ fatherId: 'a', motherId: 'b' })
  })

  it('returns nothing for people without parents', () => {
    const index = buildIndex(graph([person('x')], []))
    expect(parentsOf(index, 'x')).toEqual({ family: null, relation: null, fatherId: null, motherId: null })
  })
})

describe('childrenOf', () => {
  it('orders by sort order, then birth year', () => {
    const fam = family('f', 'p', null, ['b', 'a'])
    fam.children = fam.children.map(c => ({ ...c, sortOrder: 0 }))
    const index = buildIndex(graph([person('p'), person('a', 'unknown', 1800), person('b', 'unknown', 1805)], [fam]))
    expect(childrenOf(index, fam)).toEqual(['a', 'b'])
  })
})

describe('ahnentafel', () => {
  it('numbers ancestors 2n / 2n+1 and stops at the generation limit', () => {
    const index = buildIndex(collapseGraph())
    const { slots } = ahnentafel(index, 'me', 3)
    expect(Object.fromEntries(slots)).toEqual({ 1: 'me', 2: 'dad', 3: 'mom', 4: 'gf1', 5: 'gm1', 6: 'gf2', 7: 'gm2' })
    expect(generationOf(1)).toBe(1)
    expect(generationOf(7)).toBe(3)
    expect(generationOf(8)).toBe(4)
  })

  it('marks pedigree collapse', () => {
    const index = buildIndex(collapseGraph())
    const result = ahnentafel(index, 'me', 4)
    // gm1 (5) → ggf 10, ggm 11; gf2 (6) → ggf 12, ggm 13
    expect(result.slots.get(10)).toBe('ggf')
    expect(result.slots.get(12)).toBe('ggf')
    expect([...result.repeats].sort()).toEqual([12, 13])
    expect(result.firstSlot.get(12)).toBe(10)
  })

  it('does not expand repeats when asked', () => {
    const g = collapseGraph()
    g.persons.push(person('gggf', 'male'))
    g.families.push(family('f-ggg', 'gggf', null, ['ggf']))
    const index = buildIndex(g)
    const expanded = ahnentafel(index, 'me', 5)
    expect(expanded.slots.get(20)).toBe('gggf')
    expect(expanded.slots.get(24)).toBe('gggf')
    const compact = ahnentafel(index, 'me', 5, { expandRepeats: false })
    expect(compact.slots.get(20)).toBe('gggf')
    expect(compact.slots.has(24)).toBe(false)
  })

  it('survives cycles in bad data', () => {
    const index = buildIndex(graph(
      [person('a', 'male'), person('b', 'male')],
      [family('f1', 'b', null, ['a']), family('f2', 'a', null, ['b'])]
    ))
    const { slots } = ahnentafel(index, 'a', 10)
    expect(Object.fromEntries(slots)).toEqual({ 1: 'a', 2: 'b' })
  })

  it('is empty for unknown people', () => {
    expect(ahnentafel(buildIndex(graph([], [])), 'nobody', 4).slots.size).toBe(0)
  })
})

describe('descendants', () => {
  it('walks families and children to the depth limit', () => {
    const index = buildIndex(collapseGraph())
    const tree = descendants(index, 'ggf', 3)
    expect(tree.families).toHaveLength(1)
    expect(tree.families[0]!.partnerId).toBe('ggm')
    expect(tree.families[0]!.children.map(c => c.personId)).toEqual(['gm1', 'gf2'])
    const shallow = descendants(index, 'ggf', 0)
    expect(shallow.families[0]!.children).toEqual([])
  })

  it('marks people reached twice (cousins who married)', () => {
    const index = buildIndex(collapseGraph())
    const tree = descendants(index, 'ggf', 3)
    const [gm1, gf2] = tree.families[0]!.children
    const viaGm1 = gm1!.families[0]!.children[0]! // dad
    const viaGf2 = gf2!.families[0]!.children[0]! // mom
    expect(viaGm1.families[0]!.children[0]!.personId).toBe('me')
    expect(viaGm1.families[0]!.children[0]!.repeated).toBe(false)
    expect(viaGf2.families[0]!.children[0]!.repeated).toBe(true)
  })

  it('survives cycles in bad data', () => {
    const index = buildIndex(graph(
      [person('a'), person('b')],
      [family('f1', 'a', null, ['b']), family('f2', 'b', null, ['a'])]
    ))
    const tree = descendants(index, 'a', 20)
    expect(tree.families[0]!.children[0]!.families[0]!.children[0]!.repeated).toBe(true)
  })
})

describe('allAncestors / allDescendants', () => {
  it('collects every relative once', () => {
    const index = buildIndex(collapseGraph())
    expect([...allAncestors(index, 'me')].sort()).toEqual(['dad', 'gf1', 'gf2', 'ggf', 'ggm', 'gm1', 'gm2', 'mom'])
    expect([...allDescendants(index, 'ggm')].sort()).toEqual(['dad', 'gf2', 'gm1', 'kid1', 'kid2', 'me', 'mom'])
  })
})
