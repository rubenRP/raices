/**
 * Layout of the whole tree: everyone once, in rows by generation, with every family joined to its
 * partners and its children. Relatives by marriage and groups with no known link to the rest are in
 * it too, which is what the hourglass and the pedigree leave out.
 *
 * It is a layered drawing. People who married each other share a row and sit side by side as one
 * block, and children go below their parents. For each group of related people:
 *
 * 1. Rows: every child at least one row under each parent, as close as the data allows.
 * 2. Nets: the line of a family between two rows, from its partners to its children. A line that
 *    has to go through a row in between gets a narrow item there (a waypoint), so no card covers it.
 * 3. Order in each row: sweeps up and down towards the relatives, then swaps that save crossings.
 * 4. Positions: parents centred over their children, by least squares with no overlaps.
 * 5. Lanes: horizontal lines that would touch run at different heights.
 *
 * Coordinates are card centres in an unscaled plane, as in the hourglass.
 */
import type { TreeIndex } from './graph'
import { childrenOf } from './graph'
import { boundsOf, type Bounds } from './hourglass'

export interface FullTreeNode {
  personId: string
  x: number
  y: number
}

export interface FullTreeLink {
  key: string
  familyId: string
  d: string
  /** union: between partners side by side; descent: from partners to children. */
  kind: 'union' | 'descent'
  /** The child is adopted, fostered or a stepchild. */
  dashed: boolean
  /** The stretch of a descent that leads to each child, or to several further down. */
  branches: Array<{ childIds: string[], d: string }>
}

export interface FullTreeLayout {
  nodes: FullTreeNode[]
  links: FullTreeLink[]
  bounds: Bounds
  nodeWidth: number
  nodeHeight: number
}

/** Default width of a card. */
const WIDTH = 176
const H = 64
const H_GAP = 24
/** Gap between neighbours in a row who are not siblings. */
const KIN_GAP = 40
const PARTNER_GAP = 28
const WAYPOINT_GAP = 14
const V_GAP = 64
/** Distance between the horizontal lines of a gap, and from them to the cards. */
const LANE = 10
const LANE_MARGIN = 22
/** Distance between lines that reach the same edge of a card. */
const PORT = 20
/** Distance between groups of people with no link between them. */
const GROUP_GAP = 96
/** What a crossing is worth, in pixels of line. */
const CROSSING = 400
/** What two neighbouring siblings out of their order are worth, likewise. */
const DISORDER = 120
/** People in a group from which the search for a good order is cut short, to stay quick. */
const LARGE_GROUP = 400

/** A family with only people and relations that exist. */
interface Kin {
  id: string
  partners: string[]
  children: string[]
  dashed: Set<string>
  /** Children who are also an ancestor of a partner (impossible data): linked, but not laid out. */
  loose: string[]
}

/** What takes up room in a row: a block of people married to each other, or a waypoint (nobody). */
interface Item {
  row: number
  people: string[]
  offsets: Map<string, number>
  /** Width of the card of each person. */
  cardWidth: number
  width: number
  x: number
  /** Position among its siblings, to settle ties. */
  rank: number
  up: Net[]
  down: Net[]
}

/** Where a net meets an item: at one person, between two partners, or at a waypoint. */
interface Port {
  item: Item
  people: string[]
  shift: number
  dashed: boolean
}

interface Net {
  familyId: string
  /** Row above the net. */
  row: number
  stems: Port[]
  drops: Port[]
  lane: number
}

const r = (n: number) => Math.round(n * 10) / 10 || 0
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length

function getOrAdd<K, V>(map: Map<K, V>, key: K, make: () => V): V {
  let value = map.get(key)
  if (value === undefined) map.set(key, value = make())
  return value
}

export function layoutFullTree(index: TreeIndex, W = WIDTH): FullTreeLayout {
  const kins = readFamilies(index)
  const groups = connectedGroups(index, kins)
  const parts = groups.filter(g => g.people.length > 1).map(g => layoutGroup(g.people, g.kins, W))
  const alone = groups.filter(g => g.people.length === 1).map(g => g.people[0]!)
  if (alone.length) parts.push(layoutGrid(alone, W))
  return { ...pack(parts, W), nodeWidth: W, nodeHeight: H }
}

/* --------------------------------- reading --------------------------------- */

function readFamilies(index: TreeIndex): Kin[] {
  const kins: Kin[] = []
  for (const family of index.families.values()) {
    const partners = [...new Set([family.partner1Id, family.partner2Id])].filter((id): id is string => !!id && index.persons.has(id))
    if (partners.length === 2 && index.persons.get(partners[0]!)!.sex === 'female' && index.persons.get(partners[1]!)!.sex !== 'female') partners.reverse()
    const children = [...new Set(childrenOf(index, family))].filter(id => !partners.includes(id))
    if (partners.length + children.length < 2) continue
    const dashed = new Set(family.children.filter(c => ['adopted', 'foster', 'step'].includes(c.relation)).map(c => c.childId))
    kins.push({ id: family.id, partners, children, dashed, loose: [] })
  }
  setLooseChildren(kins)
  return kins
}

/** Takes out the children that would make someone their own ancestor, so generations are finite. */
function setLooseChildren(kins: Kin[]) {
  const byPartner = new Map<string, Kin[]>()
  for (const kin of kins) for (const id of kin.partners) getOrAdd(byPartner, id, () => []).push(kin)
  const state = new Map<string, 'open' | 'done'>()
  for (const start of byPartner.keys()) {
    if (state.has(start)) continue
    const stack = [{ id: start, next: descentSteps(byPartner, start) }]
    state.set(start, 'open')
    while (stack.length) {
      const top = stack[stack.length - 1]!
      const step = top.next.pop()
      if (!step) {
        state.set(top.id, 'done')
        stack.pop()
      } else if (state.get(step.child) === 'open') {
        if (!step.kin.loose.includes(step.child)) step.kin.loose.push(step.child)
      } else if (!state.has(step.child)) {
        state.set(step.child, 'open')
        stack.push({ id: step.child, next: descentSteps(byPartner, step.child) })
      }
    }
  }
  for (const kin of kins) kin.children = kin.children.filter(id => !kin.loose.includes(id))
}

const descentSteps = (byPartner: Map<string, Kin[]>, id: string) =>
  (byPartner.get(id) ?? []).flatMap(kin => kin.children.map(child => ({ kin, child })))

interface Group {
  people: string[]
  kins: Kin[]
}

/** Splits the tree into sets of people with no link between them, largest first. */
function connectedGroups(index: TreeIndex, kins: Kin[]): Group[] {
  const sets = new DisjointSets()
  for (const kin of kins) {
    const [first, ...rest] = [...kin.partners, ...kin.children, ...kin.loose]
    for (const id of rest) sets.join(first!, id)
  }
  const groups = new Map<string, Group>()
  for (const id of index.persons.keys()) getOrAdd(groups, sets.find(id), () => ({ people: [], kins: [] })).people.push(id)
  for (const kin of kins) groups.get(sets.find([...kin.partners, ...kin.children, ...kin.loose][0]!))!.kins.push(kin)
  return [...groups.values()].sort((a, b) => b.people.length - a.people.length)
}

class DisjointSets {
  private parent = new Map<string, string>()

  find(id: string): string {
    let root = id
    while (this.parent.has(root)) root = this.parent.get(root)!
    while (id !== root) {
      const next = this.parent.get(id)!
      this.parent.set(id, root)
      id = next
    }
    return root
  }

  join(a: string, b: string) {
    const [ra, rb] = [this.find(a), this.find(b)]
    if (ra !== rb) this.parent.set(rb, ra)
  }
}

/* ------------------------------- generations ------------------------------- */

/**
 * People who share a row because they married each other, directly or through others. A couple is
 * left apart when one is also a descendant of the other's (say, father and son married to a
 * daughter and her mother), as one row could not hold both generations.
 */
function marriageSets(kins: Kin[]): DisjointSets {
  const sets = new DisjointSets()
  const children = new Map<string, string[]>()
  for (const kin of kins) for (const id of kin.partners) getOrAdd(children, id, () => []).push(...kin.children)
  const leadsTo = (from: string, to: string) => {
    const seen = new Set([from])
    const stack = [from]
    while (stack.length) {
      for (const child of children.get(stack.pop()!) ?? []) {
        const set = sets.find(child)
        if (set === to) return true
        if (!seen.has(set)) {
          seen.add(set)
          stack.push(set)
        }
      }
    }
    return false
  }
  for (const { partners } of kins) {
    if (partners.length < 2) continue
    const [a, b] = partners.map(id => sets.find(id)) as [string, string]
    if (a === b || leadsTo(a, b) || leadsTo(b, a)) continue
    sets.join(a, b)
    children.set(sets.find(a), [...children.get(a) ?? [], ...children.get(b) ?? []])
  }
  return sets
}

/** Row of each marriage set: 0 is the oldest generation of the group. */
function assignRows(people: string[], kins: Kin[], sets: DisjointSets): Map<string, number> {
  const above = new Map<string, string[]>()
  const below = new Map<string, string[]>()
  const beside = new Map<string, string[]>()
  for (const kin of kins) {
    const partners = [...new Set(kin.partners.map(id => sets.find(id)))]
    const children = [...new Set(kin.children.map(id => sets.find(id)))]
    for (const p of partners) {
      for (const c of children) {
        getOrAdd(below, p, () => []).push(c)
        getOrAdd(above, c, () => []).push(p)
      }
      getOrAdd(beside, p, () => []).push(...partners)
    }
    for (const c of children) if (!partners.length) getOrAdd(beside, c, () => []).push(...children)
    for (const c of kin.loose) {
      const set = sets.find(c)
      for (const p of partners) {
        getOrAdd(beside, p, () => []).push(set)
        getOrAdd(beside, set, () => []).push(p)
      }
    }
  }

  // Each set where its first known relative puts it…
  const rows = new Map([[sets.find(people[0]!), 0]])
  for (const [set, row] of rows) {
    for (const [next, delta] of [[above, -1], [beside, 0], [below, 1]] as const) {
      for (const other of next.get(set) ?? []) if (!rows.has(other)) rows.set(other, row + delta)
    }
  }
  // …then children pushed under all their parents (marriages between generations)…
  const pending = new Map([...rows.keys()].map(set => [set, above.get(set)?.length ?? 0]))
  const order = [...rows.keys()].filter(set => !pending.get(set))
  for (const set of order) {
    for (const child of below.get(set) ?? []) {
      rows.set(child, Math.max(rows.get(child)!, rows.get(set)! + 1))
      pending.set(child, pending.get(child)! - 1)
      if (!pending.get(child)) order.push(child)
    }
  }
  // …and parents pulled down after them when that shortens more lines than it stretches.
  for (const set of order.reverse()) {
    const children = below.get(set) ?? []
    if (children.length <= (above.get(set)?.length ?? 0)) continue
    rows.set(set, Math.max(rows.get(set)!, Math.min(...children.map(c => rows.get(c)!)) - 1))
  }
  // Siblings of unknown parents hang from a line over them, which needs a row above.
  const orphans = kins.filter(kin => !kin.partners.length).flatMap(kin => kin.children.map(id => rows.get(sets.find(id))! - 1))
  const top = Math.min(...rows.values(), ...orphans)
  return new Map([...rows].map(([set, row]) => [set, row - top]))
}

/** Puts partners next to each other: the longest chain of marriages, with further partners after theirs. */
function orderPartners(members: string[], kins: Kin[]): string[] {
  if (members.length < 2) return members
  const partners = new Map<string, string[]>(members.map(id => [id, []]))
  for (const { partners: [a, b] } of kins) {
    if (!a || !b || !partners.has(a) || !partners.has(b) || partners.get(a)!.includes(b)) continue
    partners.get(a)!.push(b)
    partners.get(b)!.push(a)
  }
  const chainFrom = (start: string) => {
    const chains = new Map([[start, [start]]])
    let longest = [start]
    for (const [id, chain] of chains) {
      if (chain.length > longest.length) longest = chain
      for (const other of partners.get(id)!) if (!chains.has(other)) chains.set(other, [...chain, other])
    }
    return longest
  }
  const line = members.length === 2 ? [...members] : chainFrom(chainFrom(members[0]!).at(-1)!)
  for (const id of line) {
    let at = line.indexOf(id) + 2
    for (const other of partners.get(id)!) if (!line.includes(other)) line.splice(at++, 0, other)
  }
  return line
}

/* ----------------------------------- nets ----------------------------------- */

interface Chart {
  rows: Item[][]
  /** Nets by the row above them. */
  gaps: Net[][]
  /** Couples drawn side by side: the line between them. */
  unions: Array<{ familyId: string, item: Item, partners: string[] }>
  /** A first order of the rows, by a walk from this person. */
  orderFrom: (start: string) => Item[][]
}

function buildChart(people: string[], kins: Kin[], W: number): Chart {
  const sets = marriageSets(kins)
  const rowOf = assignRows(people, kins, sets)
  const rowCount = Math.max(...rowOf.values()) + 1

  const members = new Map<string, string[]>()
  // Partners first, as each family lists them (husband, wife).
  for (const id of [...kins.flatMap(k => k.partners), ...people]) {
    const list = getOrAdd(members, sets.find(id), () => [])
    if (!list.includes(id)) list.push(id)
  }
  const itemOf = new Map<string, Item>()
  for (const [set, ids] of members) {
    const item = newItem(rowOf.get(set)!, orderPartners(ids, kins), W)
    for (const id of ids) itemOf.set(id, item)
  }

  const gaps: Net[][] = Array.from({ length: rowCount }, () => [])
  const unions: Chart['unions'] = []
  const waypoints = new Map<Kin, Item[]>()
  const port = (item: Item, ids: string[] = [], dashed = false): Port => ({ item, people: ids, shift: 0, dashed })
  const addNet = (kin: Kin, row: number, stems: Port[], drops: Port[]) => {
    const net: Net = { familyId: kin.id, row, stems, drops, lane: 0 }
    gaps[row]!.push(net)
    for (const p of stems) p.item.down.push(net)
    for (const p of drops) p.item.up.push(net)
  }
  const addWaypoint = (kin: Kin, row: number) => {
    const item = newItem(row, [], W)
    getOrAdd(waypoints, kin, () => []).push(item)
    return item
  }

  for (const kin of kins) {
    const childRow = (id: string) => itemOf.get(id)!.row
    kin.children.forEach((id, rank) => {
      itemOf.get(id)!.rank = rank
    })
    if (!kin.partners.length) {
      // Siblings whose parents are unknown: a line over them, in the gap above.
      const row = Math.min(...kin.children.map(childRow)) - 1
      connectChildren(kin, row, [])
      continue
    }
    const row = Math.max(...kin.partners.map(childRow))
    const [a, b] = kin.partners
    const block = itemOf.get(a!)!
    const adjacent = b && block === itemOf.get(b) && Math.abs(block.people.indexOf(a!) - block.people.indexOf(b)) === 1
      && !unions.some(u => u.item === block && u.partners.every(id => kin.partners.includes(id)))
    let stems: Port[]
    if (adjacent) {
      unions.push({ familyId: kin.id, item: block, partners: kin.partners })
      if (!kin.children.length) continue
      stems = [port(block, kin.partners)]
    } else {
      stems = kin.partners.map((id) => {
        let from = port(itemOf.get(id)!, [id])
        for (let at = from.item.row; at < row; at++) {
          const to = addWaypoint(kin, at + 1)
          addNet(kin, at, [from], [port(to)])
          from = port(to)
        }
        return from
      })
    }
    connectChildren(kin, row, stems)
  }

  function connectChildren(kin: Kin, row: number, from: Port[]) {
    if (from.length + kin.children.length < 2) return
    let stems = from
    const last = Math.max(row + 1, ...kin.children.map(id => itemOf.get(id)!.row))
    for (let at = row; at < last; at++) {
      const drops = kin.children.filter(id => itemOf.get(id)!.row === at + 1).map(id => port(itemOf.get(id)!, [id], kin.dashed.has(id)))
      const next = at + 1 < last ? addWaypoint(kin, at + 1) : null
      if (next) drops.push(port(next))
      addNet(kin, at, stems, drops)
      if (next) stems = [port(next)]
    }
  }

  return { rows: [], gaps, unions, orderFrom: start => firstOrder([start, ...people], kins, itemOf, waypoints, rowCount) }
}

function newItem(row: number, people: string[], cardWidth: number): Item {
  const item: Item = { row, people, offsets: new Map(), cardWidth, width: 0, x: 0, rank: 0, up: [], down: [] }
  setOffsets(item)
  return item
}

function setOffsets(item: Item) {
  const n = item.people.length
  const W = item.cardWidth
  item.width = n ? n * W + (n - 1) * PARTNER_GAP : 0
  item.people.forEach((id, i) => item.offsets.set(id, (i - (n - 1) / 2) * (W + PARTNER_GAP)))
}

/**
 * First order of the rows: a walk that leaves the relatives of whoever is on the left of a couple to
 * the left of it, and those of whoever is on the right, to the right.
 */
function firstOrder(people: string[], kins: Kin[], itemOf: Map<string, Item>, waypoints: Map<Kin, Item[]>, rowCount: number): Item[][] {
  const rows: Item[][] = Array.from({ length: rowCount }, () => [])
  const asChild = new Map<string, Kin[]>()
  const asPartner = new Map<string, Kin[]>()
  for (const kin of kins) {
    for (const id of kin.children) getOrAdd(asChild, id, () => []).push(kin)
    for (const id of kin.partners) getOrAdd(asPartner, id, () => []).push(kin)
  }
  // An explicit stack: a long lineage would overflow the recursive version.
  const seen = new Set<Kin | Item>()
  const stack: Array<() => void> = []
  const run = (steps: Array<() => void>) => stack.push(...steps.reverse())
  const visitItem = (item: Item) => () => {
    if (seen.has(item)) return
    seen.add(item)
    const middle = item.people.length / 2
    const relatives = (from: Map<string, Kin[]>, ids: string[]) => ids.flatMap(id => from.get(id) ?? []).map(visitKin)
    run([
      ...relatives(asChild, item.people.slice(0, Math.ceil(middle))),
      () => rows[item.row]!.push(item),
      ...relatives(asPartner, item.people),
      ...relatives(asChild, item.people.slice(Math.ceil(middle)))
    ])
  }
  const visitKin = (kin: Kin) => () => {
    if (seen.has(kin)) return
    seen.add(kin)
    run([
      ...kin.partners.map(id => visitItem(itemOf.get(id)!)),
      () => waypoints.get(kin)?.forEach(item => rows[item.row]!.push(item)),
      ...kin.children.map(id => visitItem(itemOf.get(id)!))
    ])
  }
  for (const id of people) {
    stack.push(visitItem(itemOf.get(id)!))
    while (stack.length) stack.pop()!()
  }
  return rows
}

/* ---------------------------- order in each row ---------------------------- */

const offsetOf = (port: Port) => port.shift + (port.people.length ? mean(port.people.map(id => port.item.offsets.get(id)!)) : 0)
const portX = (port: Port) => port.item.x + offsetOf(port)
const centre = (ports: Port[]) => mean(ports.map(portX))

function gapBetween(a: Item, b: Item): number {
  if (!a.people.length || !b.people.length) return WAYPOINT_GAP
  return a.up.some(net => b.up.includes(net)) ? H_GAP : KIN_GAP
}

/**
 * Moves the items of a row to the nearest positions to `wanted` that keep their order and do not
 * overlap (isotonic regression, by pooling neighbours that collide).
 */
function placeRow(row: Item[], wanted: number[], weights?: number[]) {
  const starts: number[] = []
  const pools: Array<{ sum: number, weight: number, count: number }> = []
  let start = 0
  row.forEach((item, i) => {
    if (i) start += row[i - 1]!.width / 2 + gapBetween(row[i - 1]!, item) + item.width / 2
    starts.push(start)
    const weight = weights?.[i] ?? 1
    let pool = { sum: (wanted[i]! - start) * weight, weight, count: 1 }
    while (pools.length && pools[pools.length - 1]!.sum / pools[pools.length - 1]!.weight >= pool.sum / pool.weight) {
      const last = pools.pop()!
      pool = { sum: pool.sum + last.sum, weight: pool.weight + last.weight, count: pool.count + last.count }
    }
    pools.push(pool)
  })
  let i = 0
  for (const pool of pools) {
    for (let k = 0; k < pool.count; k++, i++) row[i]!.x = pool.sum / pool.weight + starts[i]!
  }
}

/** Orders every row by where the relatives in the row before are, downwards or upwards. */
function sweep(chart: Chart, down: boolean) {
  const rows = down ? chart.rows : [...chart.rows].reverse()
  for (const row of rows) {
    const wanted = new Map(row.map((item) => {
      const pulls = (down ? item.up : item.down).flatMap((net) => {
        const [own, others] = down ? [net.drops, net.stems] : [net.stems, net.drops]
        // Siblings of unknown parents only have each other.
        const towards = others.length ? others : down ? own : []
        return towards.length ? [centre(towards) - mean(own.filter(p => p.item === item).map(offsetOf))] : []
      })
      return [item, pulls.length ? mean(pulls) : item.x]
    }))
    row.sort((a, b) => wanted.get(a)! - wanted.get(b)! || a.rank - b.rank)
    placeRow(row, row.map(item => wanted.get(item)!))
  }
}

interface Span {
  net: Net
  min: number
  max: number
  stems: number[]
  drops: number[]
}

function spanOf(net: Net): Span {
  const stems = net.stems.map(portX)
  const drops = net.drops.map(portX)
  return { net, stems, drops, min: Math.min(...stems, ...drops), max: Math.max(...stems, ...drops) }
}

const touching = (a: Span, b: Span) => a.min < b.max + LANE && b.min < a.max + LANE

/** Crossings of two nets when the line of `a` runs above that of `b`. */
function crossings(a: Span, b: Span): number {
  let n = 0
  for (const x of a.drops) if (x > b.min && x < b.max) n++
  for (const x of b.stems) if (x > a.min && x < a.max) n++
  return n
}

const pairCost = (a: Span, b: Span) => (touching(a, b) ? CROSSING * Math.min(crossings(a, b), crossings(b, a)) : 0)

/** What it costs to have `a` just before `b`: something if they are siblings the other way round. */
function disorder(a: Item, b: Item): number {
  const net = a.up.find(net => b.up.includes(net))
  if (!net) return 0
  const place = (item: Item) => net.drops.findIndex(p => p.item === item)
  return place(a) > place(b) ? DISORDER : 0
}

function totalCost(chart: Chart): number {
  let cost = 0
  for (const row of chart.rows) for (let i = 1; i < row.length; i++) cost += disorder(row[i - 1]!, row[i]!)
  for (const gap of chart.gaps) {
    const spans = gap.map(spanOf)
    spans.forEach((a, i) => {
      cost += a.max - a.min
      for (let j = i + 1; j < spans.length; j++) cost += pairCost(a, spans[j]!)
    })
  }
  return cost
}

/** Swaps neighbours and turns couples round while that saves crossings or line. */
function improveOrder(chart: Chart): boolean {
  const spans = new Map(chart.gaps.flat().map(net => [net, spanOf(net)]))
  let improved = false
  const attempt = (items: Item[], change: () => void, undo: () => void, extra = 0) => {
    const nets = new Set(items.flatMap(item => [...item.up, ...item.down]))
    const cost = () => {
      let sum = 0
      for (const net of nets) {
        const a = spans.get(net)!
        sum += a.max - a.min
        // A pair of changed nets counts twice before and after, which does not alter the outcome much.
        for (const other of chart.gaps[net.row]!) if (other !== net) sum += pairCost(a, spans.get(other)!)
      }
      return sum
    }
    const update = () => nets.forEach(net => spans.set(net, spanOf(net)))
    const before = cost()
    change()
    update()
    if (cost() + extra < before - 1) {
      improved = true
      return true
    }
    undo()
    update()
    return false
  }
  for (const row of chart.rows) {
    for (let i = 0; i < row.length; i++) {
      const a = row[i]!
      if (a.people.length > 1) {
        const turn = () => {
          a.people.reverse()
          setOffsets(a)
        }
        attempt([a], turn, turn)
      }
      const b = row[i + 1]
      if (!b) continue
      const [ax, bx] = [a.x, b.x]
      const swapped = attempt([a, b], () => {
        b.x = ax - a.width / 2 + b.width / 2
        a.x = bx + b.width / 2 - a.width / 2
      }, () => {
        a.x = ax
        b.x = bx
      }, disorder(b, a) - disorder(a, b))
      if (swapped) [row[i], row[i + 1]] = [b, a]
    }
  }
  return improved
}

/**
 * Finds a good order of the rows. The search only gets to one near where it starts, so a group small
 * enough to be quick has several goes, from people far apart in the list.
 */
function orderRows(chart: Chart, people: string[]) {
  const large = people.length > LARGE_GROUP
  const starts = large ? 1 : 4
  let best = { cost: Number.POSITIVE_INFINITY, rows: [] as Array<Array<{ item: Item, people: string[] }>> }
  const keepBest = () => {
    placeItems(chart, 40)
    const cost = totalCost(chart)
    if (cost >= best.cost - 1) return
    best = { cost, rows: chart.rows.map(row => row.map(item => ({ item, people: [...item.people] }))) }
  }
  for (let n = 0; n < starts; n++) {
    chart.rows = chart.orderFrom(people[Math.floor(n * people.length / starts)]!)
    for (const row of chart.rows) placeRow(row, row.map(() => 0))
    keepBest()
    for (let round = 0; round < (large ? 4 : 8); round++) {
      sweep(chart, round % 2 === 0)
      for (let pass = 0; pass < 4 && improveOrder(chart); pass++) placeItems(chart, 20)
      keepBest()
    }
  }
  chart.rows = best.rows.map(row => row.map(({ item, people }) => {
    item.people = people
    setOffsets(item)
    return item
  }))
}

/* -------------------------------- positions -------------------------------- */

/**
 * Centres partners over their children and keeps relatives close, by accelerated gradient steps.
 * After each step `placeRow` puts back the order and the gaps, so any number of them is a valid
 * layout, and more of them a better one.
 */
function placeItems(chart: Chart, steps: number) {
  const items = chart.rows.flat()
  const at = new Map(items.map((item, i) => [item, i]))
  // Each term is a weighted (sum of coefficient × position)² to bring to zero.
  const terms: Array<{ ids: number[], coefs: number[], offset: number, weight: number }> = []
  const curvature = new Array<number>(items.length).fill(1e-6)
  const addTerm = (stems: Port[], drops: Port[], weight: number) => {
    const ports = [...stems.map(p => ({ p, c: 1 / stems.length })), ...drops.map(p => ({ p, c: -1 / drops.length }))]
    terms.push({
      ids: ports.map(({ p }) => at.get(p.item)!),
      coefs: ports.map(({ c }) => c),
      offset: ports.reduce((sum, { p, c }) => sum + c * offsetOf(p), 0),
      weight
    })
    for (const { p, c } of ports) curvature[at.get(p.item)!]! += 4 * weight * Math.abs(c)
  }
  for (const net of chart.gaps.flat()) {
    if (net.stems.length && net.drops.length) {
      addTerm(net.stems, net.drops, net.stems.some(p => !p.item.people.length) || net.drops.some(p => !p.item.people.length) ? 3 : 1)
      for (const drop of net.drops) addTerm(net.stems, [drop], 0.04)
    } else {
      const ports = [...net.stems, ...net.drops]
      for (let i = 1; i < ports.length; i++) addTerm([ports[i - 1]!], [ports[i]!], 0.04)
    }
  }

  let previous = items.map(item => item.x)
  let ahead = previous
  let momentum = 1
  for (let step = 0; step < steps; step++) {
    const slope = new Array<number>(items.length).fill(0)
    for (const { ids, coefs, offset, weight } of terms) {
      let value = offset
      for (let k = 0; k < ids.length; k++) value += coefs[k]! * ahead[ids[k]!]!
      for (let k = 0; k < ids.length; k++) slope[ids[k]!]! += 2 * weight * value * coefs[k]!
    }
    let i = 0
    for (const row of chart.rows) {
      const from = i
      i += row.length
      placeRow(row, row.map((_, k) => ahead[from + k]! - slope[from + k]! / curvature[from + k]!), curvature.slice(from, i))
    }
    const current = items.map(item => item.x)
    const nextMomentum = (1 + Math.sqrt(1 + 4 * momentum ** 2)) / 2
    ahead = current.map((x, k) => x + ((momentum - 1) / nextMomentum) * (x - previous[k]!))
    previous = current
    momentum = nextMomentum
  }
}

/* ---------------------------------- lines ---------------------------------- */

/** Lines that reach the same edge of a card spread along it, in the order of where they come from. */
function spreadPorts(chart: Chart) {
  for (const item of chart.rows.flat()) {
    for (const [nets, side, other] of [[item.up, 'drops', 'stems'], [item.down, 'stems', 'drops']] as const) {
      const byPerson = new Map<string, Array<{ port: Port, from: number }>>()
      for (const net of nets) {
        for (const port of net[side]) {
          if (port.item !== item || port.people.length !== 1) continue
          const rest = [...net[other], ...net[side].filter(p => p !== port)]
          getOrAdd(byPerson, port.people[0]!, () => []).push({ port, from: rest.length ? centre(rest) : 0 })
        }
      }
      for (const ports of byPerson.values()) {
        ports.sort((a, b) => a.from - b.from)
        const gap = Math.min(PORT, (item.cardWidth - 40) / ports.length)
        ports.forEach(({ port }, i) => {
          port.shift = (i - (ports.length - 1) / 2) * gap
        })
      }
    }
  }
}

/** Gives a height to each line of a gap, so that lines that would touch do not. Returns how many. */
function assignLanes(gap: Net[]): number {
  const spans = gap.map(spanOf)
  // Two vertical lines at the same place must not overlap: worth more than any crossing.
  const cost = (a: Span, b: Span) => crossings(a, b)
    + 100 * a.drops.filter(x => b.stems.some(y => Math.abs(x - y) < 4)).length
  // What each line loses by going above each other one, and in all.
  const loss = spans.map(a => spans.map(b => (a !== b && touching(a, b) ? cost(a, b) - cost(b, a) : 0)))
  const total = loss.map(row => row.reduce((sum, n) => sum + n, 0))
  const left = new Set(spans.keys())
  const placed: Span[] = []
  let count = 0
  while (left.size) {
    let next = -1
    for (const i of left) {
      if (next < 0 || total[i]! < total[next]! || (total[i] === total[next] && spans[i]!.min < spans[next]!.min)) next = i
    }
    left.delete(next)
    for (const i of left) total[i]! -= loss[i]![next]!
    const span = spans[next]!
    span.net.lane = Math.max(0, ...placed.filter(other => touching(span, other)).map(other => other.net.lane + 1))
    count = Math.max(count, span.net.lane + 1)
    placed.push(span)
  }
  return count
}

interface Part {
  nodes: FullTreeNode[]
  /** The lines, moved by the place the group gets in the whole drawing. */
  linksAt: (dx: number, dy: number) => FullTreeLink[]
}

function layoutGroup(people: string[], kins: Kin[], W: number): Part {
  const chart = buildChart(people, kins, W)
  orderRows(chart, people)
  placeItems(chart, 600)
  spreadPorts(chart)
  placeItems(chart, 300)

  const rowY: number[] = [0]
  const laneY = chart.gaps.map((gap, row) => {
    const lanes = assignLanes(gap)
    const height = Math.max(V_GAP, 2 * LANE_MARGIN + (lanes - 1) * LANE)
    rowY.push(rowY[row]! + H + height)
    return (lane: number) => rowY[row]! + H / 2 + (height - (lanes - 1) * LANE) / 2 + lane * LANE
  })

  const nodes = chart.rows.flat().flatMap(item => item.people.map(id => ({ personId: id, x: item.x + item.offsets.get(id)!, y: rowY[item.row]! })))
  const position = new Map(nodes.map(node => [node.personId, node]))

  const linksAt = (dx: number, dy: number): FullTreeLink[] => {
    const X = (x: number) => r(x + dx)
    const Y = (y: number) => r(y + dy)
    const links: FullTreeLink[] = []
    for (const { familyId, item, partners } of chart.unions) {
      const [left, right] = partners.map(id => item.x + item.offsets.get(id)!).sort((a, b) => a - b) as [number, number]
      links.push({ key: `u:${familyId}`, familyId, kind: 'union', dashed: false, branches: [], d: `M${X(left + W / 2)},${Y(rowY[item.row]!)}H${X(right - W / 2)}` })
    }
    chart.gaps.forEach((gap, row) => gap.forEach((net, i) => {
      const y = laneY[row]!(net.lane)
      const span = spanOf(net)
      const add = (key: string, d: string, branches: FullTreeLink['branches'], dashed = false) => links.push({ key: `${key}:${net.familyId}:${row}:${i}`, familyId: net.familyId, kind: 'descent', dashed, d, branches })
      const vertical = (port: Port, from: number, to: number) => `M${X(portX(port))},${Y(from)}V${Y(to)}`
      const stems = net.stems.map((port) => {
        // From between two partners, from under one, or from a waypoint.
        const from = rowY[port.item.row]! + (port.people.length === 1 ? H / 2 : 0)
        return vertical(port, from, y)
      })
      const drops = net.drops.map(port => ({
        port,
        // A waypoint leads to the children in the rows below.
        childIds: port.people.length ? port.people : chart.gaps.slice(row + 1).flat().filter(n => n.familyId === net.familyId).flatMap(n => n.drops.flatMap(p => p.people)),
        d: vertical(port, y, rowY[port.item.row]! - (port.people.length ? H / 2 : 0))
      }))
      const bar = (min: number, max: number) => (max > min ? `M${X(min)},${Y(y)}H${X(max)}` : '')
      const branches = drops.map(({ port, childIds, d }) => {
        const xs = [...span.stems, portX(port)]
        return { childIds, d: [...stems, bar(Math.min(...xs), Math.max(...xs)), port.dashed ? '' : d].join('') }
      })
      add('d', [...stems, bar(span.min, span.max), ...drops.filter(d => !d.port.dashed).map(d => d.d)].join(''), branches)
      for (const { port, childIds, d } of drops) if (port.dashed) add(`d:${port.people[0]}`, d, [{ childIds, d }], true)
    }))
    for (const kin of kins) {
      for (const child of kin.loose) {
        const to = position.get(child)!
        for (const id of kin.partners) {
          const from = position.get(id)!
          const d = `M${X(from.x)},${Y(from.y)}L${X(to.x)},${Y(to.y)}`
          links.push({ key: `l:${kin.id}:${id}:${child}`, familyId: kin.id, kind: 'descent', dashed: true, d, branches: [{ childIds: [child], d }] })
        }
      }
    }
    return links
  }
  return { nodes, linksAt }
}

/** People with no known relative, in a block of their own. */
function layoutGrid(people: string[], W: number): Part {
  const columns = Math.ceil(Math.sqrt(people.length * 2))
  const nodes = people.map((personId, i) => ({ personId, x: (i % columns) * (W + H_GAP), y: Math.floor(i / columns) * (H + H_GAP) }))
  return { nodes, linksAt: () => [] }
}

/** Sets the groups out on shelves, like lines of text, the largest first. */
function pack(parts: Part[], W: number): { nodes: FullTreeNode[], links: FullTreeLink[], bounds: Bounds } {
  const boxes = parts.map(part => ({ part, box: boundsOf(part.nodes, W, H) }))
  const area = boxes.reduce((sum, { box }) => sum + (box.width + GROUP_GAP) * (box.height + GROUP_GAP), 0)
  const shelfWidth = Math.max(Math.sqrt(area * 1.8), ...boxes.map(({ box }) => box.width))
  const nodes: FullTreeNode[] = []
  const links: FullTreeLink[] = []
  let [x, y, shelfHeight] = [0, 0, 0]
  for (const { part, box } of boxes) {
    if (x > 0 && x + box.width > shelfWidth) {
      x = 0
      y += shelfHeight + GROUP_GAP
      shelfHeight = 0
    }
    const [dx, dy] = [x - box.minX, y - box.minY]
    nodes.push(...part.nodes.map(node => ({ ...node, x: node.x + dx, y: node.y + dy })))
    links.push(...part.linksAt(dx, dy))
    x += box.width + GROUP_GAP
    shelfHeight = Math.max(shelfHeight, box.height)
  }
  return { nodes, links, bounds: boundsOf(nodes, W, H) }
}
