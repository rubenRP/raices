/**
 * "Hourglass" layout for the interactive tree: the focus person in the middle row, their ancestors
 * above (father left, mother right) and their descendants below, each descendant with their
 * partners beside them and their children centred under each couple.
 *
 * Coordinates are node centres in an unscaled plane; row 0 is the focus row, negative rows are
 * ancestors. Subtrees are laid out in disjoint horizontal intervals, so cards never overlap.
 */
import type { Graph } from '../../types/api'
import { ahnentafel, buildIndex, childrenOf, descendants, generationOf, type DescendantNode, type TreeIndex } from './graph'

export interface HourglassOptions {
  /** Ancestor generations above the focus person. */
  up: number
  /** Descendant generations below the focus person. */
  down: number
  nodeWidth?: number
  nodeHeight?: number
  /** Gap between neighbouring subtrees. */
  hGap?: number
  /** Gap between a person and their partner. */
  partnerGap?: number
  /** Gap between rows. */
  vGap?: number
}

export type HourglassRole = 'focus' | 'ancestor' | 'descendant' | 'partner'

export interface HourglassNode {
  key: string
  personId: string
  x: number
  y: number
  role: HourglassRole
  /** Row: 0 for the focus row, negative above, positive below. */
  generation: number
  /** The person is also drawn somewhere else in this chart. */
  repeated: boolean
  /** Ahnentafel number, for ancestors and the focus person. */
  ahnentafel?: number
}

export interface HourglassLink {
  key: string
  d: string
  kind: 'parents' | 'union' | 'descent'
}

export interface Bounds {
  minX: number
  minY: number
  maxX: number
  maxY: number
  width: number
  height: number
}

export interface HourglassLayout {
  nodes: HourglassNode[]
  links: HourglassLink[]
  bounds: Bounds
  nodeWidth: number
  nodeHeight: number
}

const r = (n: number) => Math.round(n * 10) / 10 || 0

export function layoutHourglass(index: TreeIndex, focusId: string, options: HourglassOptions): HourglassLayout {
  const W = options.nodeWidth ?? 176
  const H = options.nodeHeight ?? 64
  const hGap = options.hGap ?? 24
  const partnerGap = options.partnerGap ?? 28
  const vGap = options.vGap ?? 64
  const rowH = H + vGap

  const nodes: HourglassNode[] = []
  const links: HourglassLink[] = []
  if (!index.persons.has(focusId)) return { nodes, links, bounds: boundsOf([], W, H), nodeWidth: W, nodeHeight: H }

  /* ------------------------------ descendants ------------------------------ */

  const root = descendants(index, focusId, Math.max(0, options.down))

  interface Measure {
    width: number
    unitWidth: number
    partnerCount: number
    childrenSpan: number
  }
  const measures = new Map<DescendantNode, Measure>()

  const familiesWithChildren = (node: DescendantNode) => node.families.filter(f => f.children.length > 0)

  const measure = (node: DescendantNode): Measure => {
    const cached = measures.get(node)
    if (cached) return cached
    const partnerCount = node.families.filter(f => f.partnerId).length
    const unitWidth = W + partnerCount * (partnerGap + W)
    const blocks = familiesWithChildren(node).map(f =>
      f.children.reduce((sum, child) => sum + measure(child).width, 0) + hGap * (f.children.length - 1))
    const childrenSpan = blocks.length ? blocks.reduce((a, b) => a + b, 0) + hGap * (blocks.length - 1) : 0
    const m = { width: Math.max(unitWidth, childrenSpan), unitWidth, partnerCount, childrenSpan }
    measures.set(node, m)
    return m
  }

  /** Places a descendant subtree in [left, left + width) and returns the person's centre x. */
  const place = (node: DescendantNode, left: number, path: string): number => {
    const m = measure(node)
    const y = node.depth * rowH
    const families = node.families

    // Relative x (from the unit's left edge) of each family's descent point.
    let partnerIndex = 0
    const relDescent = families.map((f) => {
      if (!f.partnerId) return W / 2
      const j = partnerIndex++
      return j === 0 ? W + partnerGap / 2 : W / 2 + (j + 1) * (W + partnerGap)
    })

    // Children first, in disjoint blocks.
    let cursor = left + (m.width - m.childrenSpan) / 2
    const childXs = new Map<number, number[]>()
    families.forEach((f, fi) => {
      if (!f.children.length) return
      const xs: number[] = []
      f.children.forEach((child, ci) => {
        xs.push(place(child, cursor, `${path}.${fi}-${ci}`))
        cursor += measure(child).width + hGap
      })
      childXs.set(fi, xs)
    })

    // Then the couple row, as centred over its children as the interval allows.
    let unitLeft = left + (m.width - m.unitWidth) / 2
    if (childXs.size) {
      const offsets = [...childXs.entries()].map(([fi, xs]) => (xs[0]! + xs[xs.length - 1]!) / 2 - relDescent[fi]!)
      unitLeft = offsets.reduce((a, b) => a + b, 0) / offsets.length
      unitLeft = Math.min(Math.max(unitLeft, left), left + m.width - m.unitWidth)
    }

    const x = unitLeft + W / 2
    nodes.push({
      key: path === '0' ? 'focus' : `d:${path}`,
      personId: node.personId,
      x,
      y,
      role: path === '0' ? 'focus' : 'descendant',
      generation: node.depth,
      repeated: node.repeated,
      ...(path === '0' ? { ahnentafel: 1 } : {})
    })

    partnerIndex = 0
    let blockIndex = 0
    families.forEach((f, fi) => {
      let originX = x
      let originY = y + H / 2
      if (f.partnerId) {
        const j = partnerIndex++
        const px = x + (j + 1) * (W + partnerGap)
        nodes.push({ key: `p:${path}:${f.family.id}`, personId: f.partnerId, x: px, y, role: 'partner', generation: node.depth, repeated: false })
        if (j === 0) {
          links.push({ key: `u:${path}:${f.family.id}`, kind: 'union', d: `M${r(x + W / 2)},${r(y)}H${r(px - W / 2)}` })
          originX = x + W / 2 + partnerGap / 2
          originY = y
        } else {
          // Later partners: the union line runs under the cards in between.
          const uy = y + H / 2 + 10 + 6 * Math.min(j - 1, 3)
          links.push({ key: `u:${path}:${f.family.id}`, kind: 'union', d: `M${r(x + W / 4)},${r(y + H / 2)}V${r(uy)}H${r(px)}V${r(y + H / 2)}` })
          originX = px
          originY = uy
        }
      }
      const xs = childXs.get(fi)
      if (!xs) return
      const barY = y + H / 2 + vGap / 2 + 5 * Math.min(blockIndex++, 5)
      const minX = Math.min(originX, ...xs)
      const maxX = Math.max(originX, ...xs)
      const childTop = y + rowH - H / 2
      const drops = xs.map(cx => `M${r(cx)},${r(barY)}V${r(childTop)}`).join('')
      links.push({
        key: `c:${path}:${f.family.id}`,
        kind: 'descent',
        d: `M${r(originX)},${r(originY)}V${r(barY)}M${r(minX)},${r(barY)}H${r(maxX)}${drops}`
      })
    })
    return x
  }

  const focusX = place(root, 0, '0')

  /* ------------------------------- ancestors ------------------------------- */

  const { slots } = ahnentafel(index, focusId, Math.max(0, options.up) + 1, { expandRepeats: false })
  const widths = new Map<number, number>()
  const width = (n: number): number => {
    const cached = widths.get(n)
    if (cached !== undefined) return cached
    const fa = slots.has(2 * n)
    const mo = slots.has(2 * n + 1)
    const span = (fa ? width(2 * n) : 0) + (fa && mo ? hGap : 0) + (mo ? width(2 * n + 1) : 0)
    const w = Math.max(W, span)
    widths.set(n, w)
    return w
  }
  const ancestorX = new Map<number, number>()
  const placeAncestor = (n: number, left: number): number => {
    const fa = slots.has(2 * n)
    const mo = slots.has(2 * n + 1)
    const span = (fa ? width(2 * n) : 0) + (fa && mo ? hGap : 0) + (mo ? width(2 * n + 1) : 0)
    const start = left + (width(n) - span) / 2
    const fx = fa ? placeAncestor(2 * n, start) : null
    const mx = mo ? placeAncestor(2 * n + 1, start + (fa ? width(2 * n) + hGap : 0)) : null
    const x = fx !== null && mx !== null ? (fx + mx) / 2 : fx ?? mx ?? left + width(n) / 2
    ancestorX.set(n, x)
    return x
  }
  placeAncestor(1, 0)
  const shift = focusX - ancestorX.get(1)!

  for (const [n, personId] of [...slots.entries()].sort((a, b) => a[0] - b[0])) {
    if (n === 1) continue
    const generation = -(generationOf(n) - 1)
    nodes.push({ key: `a${n}`, personId, x: ancestorX.get(n)! + shift, y: generation * rowH, role: 'ancestor', generation, repeated: false, ahnentafel: n })
  }
  for (const n of slots.keys()) {
    const fa = slots.has(2 * n)
    const mo = slots.has(2 * n + 1)
    if (!fa && !mo) continue
    const cx = ancestorX.get(n)! + shift
    const cy = -(generationOf(n) - 1) * rowH
    const midY = cy - H / 2 - vGap / 2
    const parentBottom = cy - rowH + H / 2
    const xs = [fa ? ancestorX.get(2 * n)! + shift : null, mo ? ancestorX.get(2 * n + 1)! + shift : null].filter((v): v is number => v !== null)
    const bar = xs.length === 2 ? `M${r(xs[0]!)},${r(midY)}H${r(xs[1]!)}` : ''
    const ups = xs.map(px => `M${r(px)},${r(midY)}V${r(parentBottom)}`).join('')
    links.push({ key: `a:${n}`, kind: 'parents', d: `M${r(cx)},${r(cy - H / 2)}V${r(midY)}${bar}${ups}` })
  }

  markRepeats(nodes)
  return { nodes, links, bounds: boundsOf(nodes, W, H), nodeWidth: W, nodeHeight: H }
}

/**
 * The part of a graph that the chart shows, and nothing else: the people drawn and the families that
 * join them. Laid out with the same options, it gives the same chart.
 */
export function hourglassSubgraph(graph: Graph, focusId: string, options: HourglassOptions): Graph {
  const index = buildIndex(graph)
  const shown = new Set(layoutHourglass(index, focusId, options).nodes.map(node => node.personId))
  const ifShown = (id: string | null) => (id && shown.has(id) ? id : null)
  const families = graph.families.map((family) => {
    const relations = new Map(family.children.map(c => [c.childId, c.relation]))
    return {
      ...family,
      partner1Id: ifShown(family.partner1Id),
      partner2Id: ifShown(family.partner2Id),
      // Numbered in the order drawn, which must not depend on birth dates that may be hidden later.
      children: childrenOf(index, family)
        .filter(id => shown.has(id))
        .map((childId, sortOrder) => ({ childId, relation: relations.get(childId)!, sortOrder }))
    }
  })
  return {
    persons: graph.persons.filter(p => shown.has(p.id)),
    families: families.filter(f => [f.partner1Id, f.partner2Id, ...f.children].filter(Boolean).length > 1)
  }
}

/** Every appearance of a person after the first is marked as repeated (focus first, then ancestors, then the rest). */
function markRepeats(nodes: HourglassNode[]) {
  const priority: Record<HourglassRole, number> = { focus: 0, ancestor: 1, descendant: 2, partner: 3 }
  const order = nodes
    .map((node, i) => ({ node, i }))
    .sort((a, b) => priority[a.node.role] - priority[b.node.role] || (a.node.ahnentafel ?? 0) - (b.node.ahnentafel ?? 0) || a.i - b.i)
  const seen = new Set<string>()
  for (const { node } of order) {
    if (seen.has(node.personId)) node.repeated = true
    seen.add(node.personId)
  }
}

export function boundsOf(nodes: Array<{ x: number, y: number }>, W: number, H: number): Bounds {
  if (!nodes.length) return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 }
  const minX = Math.min(...nodes.map(n => n.x)) - W / 2
  const maxX = Math.max(...nodes.map(n => n.x)) + W / 2
  const minY = Math.min(...nodes.map(n => n.y)) - H / 2
  const maxY = Math.max(...nodes.map(n => n.y)) + H / 2
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY }
}
