/**
 * Read-only index over the whole-tree graph, shared by every chart layout.
 *
 * Conventions:
 * - A person's primary parent family is their first biological family, or their first family.
 * - In a family, the father is the partner whose sex is male (else partner 1) and the mother the
 *   partner whose sex is female (else partner 2).
 * - Ahnentafel numbering: 1 is the focus person, 2n is the father of n and 2n + 1 the mother.
 */
import type { ChildRelation } from '../../constants/domain'
import type { Graph, GraphFamily, PersonSummary } from '../../types/api'

export interface ChildFamilyLink {
  family: GraphFamily
  relation: ChildRelation
}

export interface TreeIndex {
  persons: Map<string, PersonSummary>
  families: Map<string, GraphFamily>
  /** Families each person is a child of, in graph order. */
  childFamilies: Map<string, ChildFamilyLink[]>
  /** Families each person is a partner in, in graph order. */
  partnerFamilies: Map<string, GraphFamily[]>
}

export function buildIndex(graph: Graph): TreeIndex {
  const persons = new Map(graph.persons.map(p => [p.id, p]))
  const families = new Map<string, GraphFamily>()
  const childFamilies = new Map<string, ChildFamilyLink[]>()
  const partnerFamilies = new Map<string, GraphFamily[]>()

  const push = <T>(map: Map<string, T[]>, key: string, value: T) => {
    const list = map.get(key)
    if (list) list.push(value)
    else map.set(key, [value])
  }

  for (const family of graph.families) {
    families.set(family.id, family)
    for (const partner of [family.partner1Id, family.partner2Id]) {
      if (partner && persons.has(partner)) push(partnerFamilies, partner, family)
    }
    for (const child of family.children) {
      if (persons.has(child.childId)) push(childFamilies, child.childId, { family, relation: child.relation })
    }
  }
  return { persons, families, childFamilies, partnerFamilies }
}

export function primaryParentFamily(index: TreeIndex, personId: string): ChildFamilyLink | null {
  const links = index.childFamilies.get(personId) ?? []
  return links.find(l => l.relation === 'biological') ?? links[0] ?? null
}

/** Father and mother of a family, following the sex of each partner when it is known. */
export function familyParents(index: TreeIndex, family: GraphFamily): { fatherId: string | null, motherId: string | null } {
  const p1 = family.partner1Id && index.persons.has(family.partner1Id) ? family.partner1Id : null
  const p2 = family.partner2Id && index.persons.has(family.partner2Id) ? family.partner2Id : null
  const s1 = p1 ? index.persons.get(p1)!.sex : 'unknown'
  const s2 = p2 ? index.persons.get(p2)!.sex : 'unknown'
  const sameSex = s1 === s2 && s1 !== 'unknown'
  if (!sameSex && (s1 === 'female' || s2 === 'male')) return { fatherId: p2, motherId: p1 }
  return { fatherId: p1, motherId: p2 }
}

export interface Parents {
  family: GraphFamily | null
  relation: ChildRelation | null
  fatherId: string | null
  motherId: string | null
}

export function parentsOf(index: TreeIndex, personId: string): Parents {
  const link = primaryParentFamily(index, personId)
  if (!link) return { family: null, relation: null, fatherId: null, motherId: null }
  return { family: link.family, relation: link.relation, ...familyParents(index, link.family) }
}

export function familiesAsPartner(index: TreeIndex, personId: string): GraphFamily[] {
  return index.partnerFamilies.get(personId) ?? []
}

/** The other partner of a family, or null for single-parent families. */
export function partnerIn(family: GraphFamily, personId: string): string | null {
  if (family.partner1Id === personId) return family.partner2Id
  if (family.partner2Id === personId) return family.partner1Id
  return null
}

function birthYear(p: PersonSummary | undefined): number {
  return p?.birth?.date?.start.year ?? Number.POSITIVE_INFINITY
}

/** Children of a family that exist in the index, by sort order and then birth year. */
export function childrenOf(index: TreeIndex, family: GraphFamily): string[] {
  return family.children
    .filter(c => index.persons.has(c.childId))
    .map((c, position) => ({ id: c.childId, order: c.sortOrder, position }))
    .sort((a, b) => a.order - b.order
      || birthYear(index.persons.get(a.id)) - birthYear(index.persons.get(b.id))
      || a.position - b.position)
    .map(c => c.id)
}

/** The graph with only the people in `shown`, and the families that join two or more of them. */
export function subgraph(index: TreeIndex, shown: ReadonlySet<string>): Graph {
  const ifShown = (id: string | null) => (id && shown.has(id) ? id : null)
  const families = [...index.families.values()].map((family) => {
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
    persons: [...index.persons.values()].filter(p => shown.has(p.id)),
    families: families.filter(f => [f.partner1Id, f.partner2Id, ...f.children].filter(Boolean).length > 1)
  }
}

export function generationOf(ahnentafelNumber: number): number {
  return Math.floor(Math.log2(ahnentafelNumber)) + 1
}

export interface Ahnentafel {
  /** Ahnentafel number → person id. */
  slots: Map<number, string>
  /**
   * Numbers whose person already appeared at a lower number (pedigree collapse: the same ancestor
   * reached through two lines, common after cousin marriages).
   */
  repeats: Set<number>
  /** For each repeated number, the first number where that person appears. */
  firstSlot: Map<number, number>
}

/**
 * Ancestors of `focusId` up to `generations` (1 = only the focus person).
 * With `expandRepeats` false, a repeated ancestor is listed but their own ancestors are not.
 * A person who would be their own ancestor (bad data) is never expanded, so this always ends.
 */
export function ahnentafel(index: TreeIndex, focusId: string, generations: number, options: { expandRepeats?: boolean } = {}): Ahnentafel {
  const expandRepeats = options.expandRepeats ?? true
  const slots = new Map<number, string>()
  const repeats = new Set<number>()
  const firstSlot = new Map<number, number>()
  const firstByPerson = new Map<string, number>()
  if (!index.persons.has(focusId) || generations < 1) return { slots, repeats, firstSlot }

  slots.set(1, focusId)
  firstByPerson.set(focusId, 1)
  let frontier = [1]
  for (let generation = 1; generation < generations && frontier.length; generation++) {
    const next: number[] = []
    for (const n of frontier) {
      if (repeats.has(n) && !expandRepeats) continue
      const { fatherId, motherId } = parentsOf(index, slots.get(n)!)
      for (const [parentId, number] of [[fatherId, 2 * n], [motherId, 2 * n + 1]] as const) {
        if (!parentId || inLineage(slots, n, parentId)) continue
        slots.set(number, parentId)
        const first = firstByPerson.get(parentId)
        if (first !== undefined) {
          repeats.add(number)
          firstSlot.set(number, first)
        } else {
          firstByPerson.set(parentId, number)
        }
        next.push(number)
      }
    }
    frontier = next
  }
  return { slots, repeats, firstSlot }
}

/** How far up the home person's ancestors come before everyone else in the lists of the home page. */
const RANKED_GENERATIONS = 12

/** Lowest ahnentafel number of the home person and of each of their ancestors. */
export function homeLine(index: TreeIndex, homePersonId: string | null): Map<string, number> {
  const numbers = new Map<string, number>()
  if (!homePersonId) return numbers
  const { slots } = ahnentafel(index, homePersonId, RANKED_GENERATIONS, { expandRepeats: false })
  for (const [n, personId] of [...slots].sort((a, b) => a[0] - b[0])) {
    if (!numbers.has(personId)) numbers.set(personId, n)
  }
  return numbers
}

/** True when `personId` is already `n` or one of its descendants down to the focus (a cycle). */
function inLineage(slots: Map<number, string>, n: number, personId: string): boolean {
  for (let k = n; k >= 1; k = Math.floor(k / 2)) {
    if (slots.get(k) === personId) return true
  }
  return false
}

export interface DescendantFamily {
  family: GraphFamily
  partnerId: string | null
  children: DescendantNode[]
}

export interface DescendantNode {
  personId: string
  depth: number
  /** Already shown elsewhere in this tree (e.g. a child of two descendants who married). */
  repeated: boolean
  families: DescendantFamily[]
}

/**
 * Descendants of `rootId` down to `maxDepth` generations below it (0 = only the root and their
 * partners). People reached twice are marked `repeated` and not expanded again.
 */
export function descendants(index: TreeIndex, rootId: string, maxDepth: number, seen = new Set<string>()): DescendantNode {
  const build = (personId: string, depth: number): DescendantNode => {
    const repeated = seen.has(personId)
    seen.add(personId)
    const node: DescendantNode = { personId, depth, repeated, families: [] }
    if (repeated) return node
    for (const family of familiesAsPartner(index, personId)) {
      const partnerId = partnerIn(family, personId)
      const usable = partnerId && index.persons.has(partnerId) ? partnerId : null
      const children = depth < maxDepth
        ? childrenOf(index, family).filter(id => id !== personId).map(id => build(id, depth + 1))
        : []
      node.families.push({ family, partnerId: usable, children })
    }
    return node
  }
  return build(rootId, 0)
}

/** Every ancestor of `personId` (any distance), cycle-safe. */
export function allAncestors(index: TreeIndex, personId: string): Set<string> {
  const result = new Set<string>()
  const stack = [personId]
  while (stack.length) {
    const id = stack.pop()!
    for (const link of index.childFamilies.get(id) ?? []) {
      for (const parent of [link.family.partner1Id, link.family.partner2Id]) {
        if (parent && parent !== personId && index.persons.has(parent) && !result.has(parent)) {
          result.add(parent)
          stack.push(parent)
        }
      }
    }
  }
  return result
}

/** Every descendant of `personId` (any distance), cycle-safe. */
export function allDescendants(index: TreeIndex, personId: string): Set<string> {
  const result = new Set<string>()
  const stack = [personId]
  while (stack.length) {
    const id = stack.pop()!
    for (const family of familiesAsPartner(index, id)) {
      for (const child of family.children) {
        if (child.childId !== personId && index.persons.has(child.childId) && !result.has(child.childId)) {
          result.add(child.childId)
          stack.push(child.childId)
        }
      }
    }
  }
  return result
}
