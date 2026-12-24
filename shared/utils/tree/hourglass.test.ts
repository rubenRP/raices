import { describe, expect, it } from 'vitest'
import type { Graph } from '../../types/api'
import { buildIndex } from './graph'
import { hourglassSubgraph, layoutHourglass, type HourglassLayout } from './hourglass'
import { collapseGraph, family, graph, person } from './test-graph'

const W = 176
const H = 64
const MIN_GAP = 24

function expectNoOverlap(layout: HourglassLayout) {
  const byRow = new Map<number, number[]>()
  for (const n of layout.nodes) {
    const row = byRow.get(n.y) ?? []
    row.push(n.x)
    byRow.set(n.y, row)
  }
  for (const xs of byRow.values()) {
    xs.sort((a, b) => a - b)
    for (let i = 1; i < xs.length; i++) {
      expect(xs[i]! - xs[i - 1]!).toBeGreaterThanOrEqual(W + MIN_GAP - 0.01)
    }
  }
}

function node(layout: HourglassLayout, key: string) {
  const found = layout.nodes.find(n => n.key === key)
  if (!found) throw new Error(`missing node ${key}`)
  return found
}

describe('layoutHourglass', () => {
  it('places ancestors above and descendants below the focus', () => {
    const layout = layoutHourglass(buildIndex(collapseGraph()), 'me', { up: 2, down: 1 })
    const focus = node(layout, 'focus')
    expect(focus.personId).toBe('me')
    expect(focus.y).toBe(0)
    const dad = node(layout, 'a2')
    const mom = node(layout, 'a3')
    expect(dad.personId).toBe('dad')
    expect(dad.y).toBeLessThan(0)
    expect(dad.x).toBeLessThan(mom.x)
    expect((dad.x + mom.x) / 2).toBeCloseTo(focus.x)
    const kids = layout.nodes.filter(n => n.role === 'descendant')
    expect(kids.map(k => k.personId).sort()).toEqual(['kid1', 'kid2'])
    expect(kids.every(k => k.y > 0)).toBe(true)
    const wife = layout.nodes.find(n => n.role === 'partner')!
    expect(wife.personId).toBe('wife')
    expect(wife.y).toBe(0)
    expect(wife.x).toBeGreaterThan(focus.x)
    // Children centred under the couple.
    const centre = (kids[0]!.x + kids[1]!.x) / 2
    expect(centre).toBeCloseTo(focus.x + W / 2 + 14)
    expectNoOverlap(layout)
  })

  it('respects the generation limits', () => {
    const layout = layoutHourglass(buildIndex(collapseGraph()), 'me', { up: 1, down: 0 })
    expect(layout.nodes.map(n => n.personId).sort()).toEqual(['dad', 'me', 'mom', 'wife'])
    expect(layout.links.some(l => l.kind === 'descent')).toBe(false)
  })

  it('marks collapsed ancestors once and does not expand them', () => {
    const layout = layoutHourglass(buildIndex(collapseGraph()), 'me', { up: 4, down: 0 })
    const ggf = layout.nodes.filter(n => n.personId === 'ggf')
    expect(ggf).toHaveLength(2)
    expect(ggf.filter(n => n.repeated)).toHaveLength(1)
    expectNoOverlap(layout)
  })

  it('lays out several partners with their own children', () => {
    const g = graph(
      [person('p', 'male'), person('a', 'female'), person('b', 'female'), person('a1'), person('a2'), person('b1')],
      [family('fa', 'p', 'a', ['a1', 'a2']), family('fb', 'p', 'b', ['b1'])]
    )
    const layout = layoutHourglass(buildIndex(g), 'p', { up: 2, down: 2 })
    const partners = layout.nodes.filter(n => n.role === 'partner')
    expect(partners.map(n => n.personId)).toEqual(['a', 'b'])
    expect(layout.links.filter(l => l.kind === 'union')).toHaveLength(2)
    expect(layout.links.filter(l => l.kind === 'descent')).toHaveLength(2)
    const a1 = layout.nodes.find(n => n.personId === 'a1')!
    const b1 = layout.nodes.find(n => n.personId === 'b1')!
    expect(a1.x).toBeLessThan(b1.x)
    expectNoOverlap(layout)
  })

  it('never overlaps on a large generated tree', () => {
    // Deterministic pseudo-random tree: 4 generations of descendants and 5 of ancestors.
    let seed = 7
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const persons = [person('root', 'male')]
    const families: Graph['families'] = []
    let id = 0
    const grow = (pid: string, depth: number) => {
      if (depth === 4) return
      const partners = 1 + Math.floor(rand() * 2)
      for (let k = 0; k < partners; k++) {
        const partner = `s${id++}`
        persons.push(person(partner, 'female'))
        const kids = Array.from({ length: Math.floor(rand() * 4) }, () => `c${id++}`)
        kids.forEach(kid => persons.push(person(kid, rand() > 0.5 ? 'male' : 'female')))
        families.push(family(`f${id++}`, pid, partner, kids))
        kids.forEach(kid => grow(kid, depth + 1))
      }
    }
    grow('root', 0)
    const addParents = (child: string, depth: number) => {
      if (depth === 5 || rand() < 0.15) return
      const f = `af${id++}`
      const m = `am${id++}`
      persons.push(person(f, 'male'), person(m, 'female'))
      families.push(family(`fam${id++}`, f, rand() < 0.2 ? null : m, [child]))
      addParents(f, depth + 1)
      addParents(m, depth + 1)
    }
    addParents('root', 0)
    const g: Graph = graph(persons, families)
    const layout = layoutHourglass(buildIndex(g), 'root', { up: 5, down: 4 })
    expect(layout.nodes.length).toBeGreaterThan(30)
    expectNoOverlap(layout)
    expect(new Set(layout.nodes.map(n => n.key)).size).toBe(layout.nodes.length)
    for (const link of layout.links) expect(link.d).toMatch(/^M[-\d.]+,[-\d.]+/)
  })

  it('reports bounds that contain every card', () => {
    const layout = layoutHourglass(buildIndex(collapseGraph()), 'me', { up: 3, down: 2 })
    for (const n of layout.nodes) {
      expect(n.x - W / 2).toBeGreaterThanOrEqual(layout.bounds.minX)
      expect(n.x + W / 2).toBeLessThanOrEqual(layout.bounds.maxX)
      expect(n.y - H / 2).toBeGreaterThanOrEqual(layout.bounds.minY)
      expect(n.y + H / 2).toBeLessThanOrEqual(layout.bounds.maxY)
    }
  })

  it('returns an empty layout for an unknown focus', () => {
    const layout = layoutHourglass(buildIndex(collapseGraph()), 'nobody', { up: 3, down: 3 })
    expect(layout.nodes).toEqual([])
  })
})

describe('hourglassSubgraph', () => {
  const options = { up: 1, down: 1 }

  it('keeps only the people drawn and the families between them', () => {
    const part = hourglassSubgraph(collapseGraph(), 'dad', options)
    expect(part.persons.map(p => p.id).sort()).toEqual(['dad', 'gf1', 'gm1', 'me', 'mom', 'wife'])
    // Mom's own parents are not drawn, and neither are the children of "me".
    expect(part.families.map(f => [f.id, f.children.map(c => c.childId)])).toEqual([['f-me', []], ['f-parents', ['me']], ['f-pat', ['dad']]])
  })

  it('gives the same chart, even without birth dates to sort by', () => {
    const whole = graph(
      [person('pa', 'male'), person('ma', 'female'), person('young', 'male', 1950), person('old', 'female', 1940), person('other')],
      [{ ...family('f', 'pa', 'ma', ['young', 'old']), children: ['young', 'old'].map(childId => ({ childId, relation: 'biological', sortOrder: 0 })) }]
    )
    const part = hourglassSubgraph(whole, 'pa', options)
    const undated = { ...part, persons: part.persons.map(p => ({ ...p, birth: null })) }
    expect(layoutHourglass(buildIndex(undated), 'pa', options)).toEqual(layoutHourglass(buildIndex(whole), 'pa', options))
  })
})
