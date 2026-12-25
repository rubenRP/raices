import { describe, expect, it } from 'vitest'
import type { Graph } from '../../types/api'
import { layoutFullTree, type FullTreeLayout } from './full'
import { buildIndex } from './graph'
import { collapseGraph, family, graph, person } from './test-graph'

const layoutOf = (g: Graph, width?: number) => layoutFullTree(buildIndex(g), width)

function at(layout: FullTreeLayout, id: string) {
  const found = layout.nodes.find(n => n.personId === id)
  if (!found) throw new Error(`missing ${id}`)
  return found
}

type Segment = { family: string, x1: number, y1: number, x2: number, y2: number }

function segments(layout: FullTreeLayout): Segment[] {
  return layout.links.flatMap(({ familyId, d }) => {
    let [x, y] = [0, 0]
    return [...d.matchAll(/([MLHV])(-?[\d.]+)(?:,(-?[\d.]+))?/g)].flatMap(([, command, a, b]) => {
      const from = { x, y }
      if (command === 'V') y = Number(a)
      else x = Number(a)
      if (b !== undefined) y = Number(b)
      return command === 'M' ? [] : [{ family: familyId, x1: Math.min(from.x, x), y1: Math.min(from.y, y), x2: Math.max(from.x, x), y2: Math.max(from.y, y) }]
    })
  })
}

/** What any drawing must hold: everyone once, no card over another, no line over a card or along another family's. */
function expectSound(g: Graph, layout: FullTreeLayout) {
  expect(layout.nodes.map(n => n.personId).sort()).toEqual(g.persons.map(p => p.id).sort())
  const { nodeWidth: W, nodeHeight: H } = layout
  layout.nodes.forEach((a, i) => {
    for (const b of layout.nodes.slice(i + 1)) {
      expect(Math.abs(a.x - b.x) >= W + 20 || Math.abs(a.y - b.y) >= H + 20, `${a.personId} over ${b.personId}`).toBe(true)
    }
  })
  const lines = segments(layout)
  for (const s of lines) {
    const covered = layout.nodes.find(n => s.x2 > n.x - W / 2 + 1 && s.x1 < n.x + W / 2 - 1 && s.y2 > n.y - H / 2 + 1 && s.y1 < n.y + H / 2 - 1)
    expect(covered?.personId, `line of ${s.family}`).toBeUndefined()
  }
  lines.forEach((a, i) => {
    for (const b of lines.slice(i + 1)) {
      if (a.family === b.family) continue
      const along = (a.x1 === a.x2 && b.x1 === b.x2 && Math.abs(a.x1 - b.x1) < 2 && a.y1 < b.y2 && b.y1 < a.y2)
        || (a.y1 === a.y2 && b.y1 === b.y2 && Math.abs(a.y1 - b.y1) < 2 && a.x1 < b.x2 && b.x1 < a.x2)
      expect(along, `${a.family} along ${b.family}`).toBe(false)
    }
  })
}

/** Every person the family names is touched by one of its lines, and those lines are all joined. */
function expectJoined(layout: FullTreeLayout, familyId: string, ids: string[]) {
  const { nodeWidth: W, nodeHeight: H } = layout
  const lines = segments(layout).filter(s => s.family === familyId)
  const meet = (a: Segment, b: Segment) => a.x1 <= b.x2 + 0.2 && b.x1 <= a.x2 + 0.2 && a.y1 <= b.y2 + 0.2 && b.y1 <= a.y2 + 0.2
  const reached = new Set(lines.slice(0, 1))
  for (const a of reached) for (const b of lines) if (meet(a, b)) reached.add(b)
  expect(reached.size).toBe(lines.length)
  for (const id of ids) {
    const { x, y } = at(layout, id)
    const card = { family: '', x1: x - W / 2, x2: x + W / 2, y1: y - H / 2, y2: y + H / 2 }
    expect(lines.some(s => meet(s, card)), `${id} in ${familyId}`).toBe(true)
  }
}

function expectAllJoined(g: Graph, layout: FullTreeLayout) {
  for (const f of g.families) {
    expectJoined(layout, f.id, [f.partner1Id, f.partner2Id, ...f.children.map(c => c.childId)].filter(id => id !== null))
  }
}

describe('layoutFullTree', () => {
  it('draws everyone once, even an ancestor reached through two lines', () => {
    const g = collapseGraph()
    const layout = layoutOf(g)
    expectSound(g, layout)
    expectAllJoined(g, layout)
    expect(at(layout, 'gf1').y).toBe(at(layout, 'gm2').y)
    expect(at(layout, 'ggf').y).toBeLessThan(at(layout, 'gm1').y)
    expect(at(layout, 'me').x).toBeCloseTo((at(layout, 'dad').x + at(layout, 'mom').x) / 2, 0)
  })

  it('includes in-laws and their families, which the hourglass leaves out', () => {
    const g = graph(
      ['dad', 'mom', 'me', 'sis', 'husband', 'nephew', 'wife', 'fatherInLaw', 'motherInLaw', 'brotherInLaw'].map(id => person(id)),
      [
        family('f1', 'dad', 'mom', ['me', 'sis']),
        family('f2', 'husband', 'sis', ['nephew']),
        family('f3', 'me', 'wife'),
        family('f4', 'fatherInLaw', 'motherInLaw', ['wife', 'brotherInLaw'])
      ]
    )
    const layout = layoutOf(g)
    expectSound(g, layout)
    expectAllJoined(g, layout)
    expect(at(layout, 'fatherInLaw').y).toBe(at(layout, 'dad').y)
    expect(at(layout, 'brotherInLaw').y).toBe(at(layout, 'me').y)
  })

  it('keeps unmarried siblings in their order', () => {
    const layout = layoutOf(graph(['a', 'b', 'c', 'dad'].map(id => person(id)), [family('f', 'dad', null, ['c', 'a', 'b'])]))
    const xs = ['c', 'a', 'b'].map(id => at(layout, id).x)
    expect(xs).toEqual([...xs].sort((a, b) => a - b))
  })

  it('joins several partners, and partners of partners', () => {
    const g = graph(
      ['a', 'w1', 'w2', 'w3', 'other', 'k1', 'k2', 'k3', 'k4'].map(id => person(id)),
      [family('f1', 'a', 'w1', ['k1']), family('f2', 'a', 'w2', ['k2', 'k3']), family('f3', 'a', 'w3', ['k4']), family('f4', 'other', 'w3')]
    )
    const layout = layoutOf(g)
    expectSound(g, layout)
    expectAllJoined(g, layout)
    expect(new Set(['a', 'w1', 'w2', 'w3', 'other'].map(id => at(layout, id).y)).size).toBe(1)
  })

  it('takes a line past the rows in between when generations marry', () => {
    const g = graph(
      ['grandpa', 'grandma', 'uncle', 'brother', 'niece', 'child'].map(id => person(id)),
      [family('f1', 'grandpa', 'grandma', ['uncle', 'brother']), family('f2', 'brother', null, ['niece']), family('f3', 'uncle', 'niece', ['child'])]
    )
    const layout = layoutOf(g)
    expectSound(g, layout)
    expectAllJoined(g, layout)
    expect(at(layout, 'uncle').y).toBe(at(layout, 'niece').y)
    expect(at(layout, 'brother').y).toBeLessThan(at(layout, 'uncle').y)
  })

  it('knows which stretch of each line leads to each child, through the rows in between', () => {
    // "low" married a niece, so he is two rows below his parents.
    const layout = layoutOf(graph(
      ['dad', 'mom', 'high', 'low', 'niece'].map(id => person(id)),
      [family('f', 'dad', 'mom', ['high', 'low']), family('f-high', 'high', null, ['niece']), family('f-low', 'low', 'niece')]
    ))
    const { nodeHeight: H } = layout
    const rowOf = (id: string) => at(layout, id).y
    expect(rowOf('low')).toBeGreaterThan(rowOf('high'))
    const branches = (childId: string) => layout.links.filter(link => link.familyId === 'f')
      .flatMap(link => link.branches.filter(b => b.childIds.includes(childId)).map(b => ({ ...link, d: b.d })))
    for (const [child, sibling] of [['high', 'low'], ['low', 'high']] as const) {
      const lines = segments({ ...layout, links: branches(child) })
      const reaches = (id: string) => lines.some(s => Math.abs(s.x1 - at(layout, id).x) < 1 && s.x1 === s.x2 && Math.abs(s.y2 - (rowOf(id) - H / 2)) < 1)
      expect(Math.min(...lines.map(s => s.y1))).toBeCloseTo(rowOf('dad'), 0)
      expect(reaches(child), child).toBe(true)
      expect(reaches(sibling), sibling).toBe(false)
    }
  })

  it('leaves in two rows a couple that one row cannot hold', () => {
    // Father and son married to a daughter and her mother.
    const g = graph(
      ['father', 'son', 'mother', 'daughter'].map(id => person(id)),
      [family('f1', 'father', null, ['son']), family('f2', null, 'mother', ['daughter']), family('f3', 'son', 'mother'), family('f4', 'father', 'daughter')]
    )
    const layout = layoutOf(g)
    expectSound(g, layout)
    expectAllJoined(g, layout)
  })

  it('joins a child to both its families, dashing the one that is not biological', () => {
    const g = graph(
      ['dad', 'mom', 'foster1', 'foster2', 'kid'].map(id => person(id)),
      [family('birth', 'dad', 'mom', ['kid']), family('adoptive', 'foster1', 'foster2', [['kid', 'adopted']])]
    )
    const layout = layoutOf(g)
    expectSound(g, layout)
    expectAllJoined(g, layout)
    expect(new Set(layout.links.filter(l => l.dashed).map(l => l.familyId))).toEqual(new Set(['adoptive']))
  })

  it('joins siblings whose parents are unknown', () => {
    const g = graph(['s1', 's2', 's3'].map(id => person(id)), [family('f', null, null, ['s1', 's2', 's3'])])
    const layout = layoutOf(g)
    expectSound(g, layout)
    expectAllJoined(g, layout)
    expect(['s1', 's2', 's3'].map(id => at(layout, id).y)).toEqual([0, 0, 0].map(() => at(layout, 's1').y))
  })

  it('sets apart people with no link between them', () => {
    const g = graph(['a', 'b', 'c', 'd', 'alone1', 'alone2'].map(id => person(id)), [family('f1', 'a', 'b'), family('f2', 'c', null, ['d'])])
    expectSound(g, layoutOf(g))
  })

  it('survives impossible and empty data', () => {
    expect(layoutOf(graph([], [])).nodes).toEqual([])
    const g = graph(['a', 'b', 'c'].map(id => person(id)), [
      family('f1', 'a', null, ['b']), family('f2', 'b', null, ['a', 'c']), family('f3', 'c', 'c', ['c', 'missing'])
    ])
    const layout = layoutOf(g)
    expect(layout.nodes).toHaveLength(3)
    expect(layout.links.every(l => !l.d.includes('NaN'))).toBe(true)
    expect(new Set(layout.links.map(l => l.familyId))).toEqual(new Set(['f1', 'f2']))
  })

  it('holds for large random trees', () => {
    for (const seed of [1, 2, 3]) {
      const g = randomGraph(seed, 90)
      const layout = layoutOf(g)
      expectSound(g, layout)
      expectAllJoined(g, layout)
    }
  })

  it('holds for narrower cards', () => {
    const g = randomGraph(1, 90)
    const layout = layoutOf(g, 152)
    expect(layout.nodeWidth).toBe(152)
    expect(layout.bounds.width).toBeLessThan(layoutOf(g).bounds.width)
    expectSound(g, layout)
    expectAllJoined(g, layout)
  })
})

/** People added one by one as a parent, partner or child of someone already in the tree. */
function randomGraph(seed: number, size: number): Graph {
  let state = seed
  const pick = (n: number) => {
    state = (state * 48271) % 2147483647
    return state % n
  }
  const persons = [person('p0')]
  const families = [] as Graph['families']
  while (persons.length < size) {
    const id = `p${persons.length}`
    const other = persons[pick(persons.length)]!.id
    const parents = families.find(f => f.children.some(c => c.childId === other))
    const own = families.filter(f => f.partner1Id === other || f.partner2Id === other)
    const kind = pick(5)
    if (kind === 0 && parents?.partner2Id) continue
    persons.push(person(id))
    if (kind === 0 && parents) parents.partner2Id = id
    else if (kind === 0) families.push(family(`f${families.length}`, id, null, [other]))
    else if (kind === 1 && own.length < 2) families.push(family(`f${families.length}`, other, id))
    else if (own.length) own[pick(own.length)]!.children.push({ childId: id, relation: 'biological', sortOrder: persons.length })
    else families.push(family(`f${families.length}`, other, null, [id]))
  }
  return graph(persons, families)
}
