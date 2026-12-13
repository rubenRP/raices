/**
 * Classic horizontal pedigree: the focus person on the left and each generation of ancestors in
 * the next column to the right. Each slot sits at the vertical centre of the slots of its own
 * ancestors (Ahnentafel layout), so the chart is a perfect binary tree on its side.
 */
import { ahnentafel, generationOf, type TreeIndex } from './graph'
import { boundsOf, type Bounds } from './hourglass'

export interface PedigreeOptions {
  /** Columns including the focus person (2 = focus and parents). */
  generations: number
  nodeWidth?: number
  nodeHeight?: number
  /** Horizontal gap between columns. */
  colGap?: number
  /** Vertical gap between slots of the last column. */
  rowGap?: number
}

export interface PedigreeSlot {
  /** Ahnentafel number: 1 focus, 2n father, 2n + 1 mother. */
  number: number
  generation: number
  x: number
  y: number
  /** Null for an unknown ancestor whose child is known (an invitation to research). */
  personId: string | null
  role: 'focus' | 'father' | 'mother'
  /** Person id of the child this slot is a parent of. */
  childPersonId: string | null
  repeated: boolean
  /** For repeated slots, the first slot where the person appears. */
  firstNumber: number | null
}

export interface PedigreeLink {
  key: string
  d: string
  /** Leads to an empty slot. */
  empty: boolean
}

export interface PedigreeLayout {
  slots: PedigreeSlot[]
  links: PedigreeLink[]
  bounds: Bounds
  nodeWidth: number
  nodeHeight: number
}

const r = (n: number) => Math.round(n * 10) / 10 || 0

export function layoutPedigree(index: TreeIndex, focusId: string, options: PedigreeOptions): PedigreeLayout {
  const G = Math.max(1, Math.floor(options.generations))
  const W = options.nodeWidth ?? 200
  const H = options.nodeHeight ?? 56
  const colGap = options.colGap ?? 40
  const rowGap = options.rowGap ?? 12
  const unit = H + rowGap
  const total = 2 ** (G - 1) * unit

  const { slots: people, repeats, firstSlot } = ahnentafel(index, focusId, G)
  const slots: PedigreeSlot[] = []
  const links: PedigreeLink[] = []
  if (!people.size) return { slots, links, bounds: boundsOf([], W, H), nodeWidth: W, nodeHeight: H }

  const position = (n: number) => {
    const g = generationOf(n)
    const i = n - 2 ** (g - 1)
    return { x: (g - 1) * (W + colGap), y: (i + 0.5) * 2 ** (G - g) * unit - total / 2 }
  }

  for (let n = 1; n < 2 ** G; n++) {
    const personId = people.get(n) ?? null
    const childPersonId = n === 1 ? null : people.get(Math.floor(n / 2)) ?? null
    // Show a slot when it is known, or when it is the missing parent of a known person.
    if (!personId && !childPersonId) continue
    const { x, y } = position(n)
    slots.push({
      number: n,
      generation: generationOf(n),
      x,
      y,
      personId,
      role: n === 1 ? 'focus' : n % 2 === 0 ? 'father' : 'mother',
      childPersonId,
      repeated: repeats.has(n),
      firstNumber: firstSlot.get(n) ?? null
    })
    if (n > 1) {
      const child = position(Math.floor(n / 2))
      const midX = child.x + W / 2 + colGap / 2
      links.push({
        key: `l${n}`,
        empty: !personId,
        d: `M${r(child.x + W / 2)},${r(child.y)}H${r(midX)}V${r(y)}H${r(x - W / 2)}`
      })
    }
  }
  return { slots, links, bounds: boundsOf(slots, W, H), nodeWidth: W, nodeHeight: H }
}

export interface GenerationCoverage {
  /** 2 = parents, 3 = grandparents, 4 = great-grandparents… */
  generation: number
  /** Ancestors of this generation already in the tree. */
  found: number
  /** Ancestors every person has in this generation: 2 parents, 4 grandparents… */
  total: number
}

/**
 * How complete each generation of ancestors is, from parents up to `generations` (counting the
 * focus person as generation 1). A person reached through two lines (pedigree collapse) fills
 * both slots, as in any Ahnentafel.
 */
export function generationCoverage(index: TreeIndex, focusId: string, generations: number): GenerationCoverage[] {
  const { slots } = ahnentafel(index, focusId, generations)
  const rows: GenerationCoverage[] = []
  for (let g = 2; g <= generations; g++) rows.push({ generation: g, found: 0, total: 2 ** (g - 1) })
  for (const n of slots.keys()) {
    const row = rows[generationOf(n) - 2]
    if (row) row.found++
  }
  return rows
}
