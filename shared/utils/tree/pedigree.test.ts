import { describe, expect, it } from 'vitest'
import { buildIndex } from './graph'
import { generationCoverage, layoutPedigree } from './pedigree'
import { collapseGraph, family, graph, person } from './test-graph'

describe('layoutPedigree', () => {
  it('places generations in columns, fathers above mothers', () => {
    const layout = layoutPedigree(buildIndex(collapseGraph()), 'me', { generations: 3 })
    const slot = (n: number) => layout.slots.find(s => s.number === n)!
    expect(layout.slots.map(s => s.number)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(slot(1).x).toBe(0)
    expect(slot(2).x).toBe(slot(3).x)
    expect(slot(4).x).toBeGreaterThan(slot(2).x)
    expect(slot(2).y).toBeLessThan(slot(3).y)
    expect(slot(2).role).toBe('father')
    expect(slot(3).role).toBe('mother')
    // Each person is centred between their parents.
    expect(slot(2).y).toBeCloseTo((slot(4).y + slot(5).y) / 2)
    expect(slot(1).y).toBeCloseTo(0)
  })

  it('offers empty slots only for missing parents of known people', () => {
    const g = graph([person('me', 'male'), person('mom', 'female')], [family('f', null, 'mom', ['me'])])
    const layout = layoutPedigree(buildIndex(g), 'me', { generations: 4 })
    expect(layout.slots.map(s => [s.number, s.personId])).toEqual([
      [1, 'me'], [2, null], [3, 'mom'], [6, null], [7, null]
    ])
    expect(layout.slots.find(s => s.number === 6)!.childPersonId).toBe('mom')
    expect(layout.links.filter(l => l.empty).map(l => l.key).sort()).toEqual(['l2', 'l6', 'l7'])
  })

  it('never overlaps slots in a column', () => {
    const layout = layoutPedigree(buildIndex(collapseGraph()), 'me', { generations: 5, nodeHeight: 56, rowGap: 12 })
    const columns = new Map<number, number[]>()
    for (const s of layout.slots) columns.set(s.x, [...(columns.get(s.x) ?? []), s.y])
    for (const ys of columns.values()) {
      ys.sort((a, b) => a - b)
      for (let i = 1; i < ys.length; i++) expect(ys[i]! - ys[i - 1]!).toBeGreaterThanOrEqual(56 + 12 - 0.01)
    }
  })

  it('marks repeated ancestors with their first slot', () => {
    const layout = layoutPedigree(buildIndex(collapseGraph()), 'me', { generations: 4 })
    const repeated = layout.slots.filter(s => s.repeated)
    expect(repeated.map(s => [s.number, s.firstNumber])).toEqual([[12, 10], [13, 11]])
  })

  it('is empty for an unknown person', () => {
    expect(layoutPedigree(buildIndex(collapseGraph()), 'x', { generations: 4 }).slots).toEqual([])
  })
})

describe('generationCoverage', () => {
  it('counts the known ancestors of each generation, repeats included', () => {
    expect(generationCoverage(buildIndex(collapseGraph()), 'me', 5)).toEqual([
      { generation: 2, found: 2, total: 2 },
      { generation: 3, found: 4, total: 4 },
      { generation: 4, found: 4, total: 8 },
      { generation: 5, found: 0, total: 16 }
    ])
  })

  it('reports empty generations for a person without parents', () => {
    expect(generationCoverage(buildIndex(collapseGraph()), 'ggf', 3)).toEqual([
      { generation: 2, found: 0, total: 2 },
      { generation: 3, found: 0, total: 4 }
    ])
  })
})
