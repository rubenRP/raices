/**
 * Who is what to a person: parents, siblings, great-uncles, second cousins, in-laws…, and the
 * people and families in between, so a chart can pick them out.
 *
 * Every relation is a route of steps from the focus person: up to a parent, down to a child, or
 * across to a partner. A route never goes through the same person twice, which is what keeps
 * siblings apart from cousins.
 */
import { KIN_GROUPS, type KinGroup } from '../../constants/domain'
import type { GraphFamily } from '../../types/api'
import { childrenOf, familiesAsPartner, partnerIn, primaryParentFamily, type TreeIndex } from './graph'

/** U: up to a parent; D: down to a child; X: across to a partner. */
const ROUTES: Record<KinGroup, readonly string[]> = {
  parents: ['U'],
  children: ['D'],
  siblings: ['UD'],
  grandparents: ['UU'],
  grandchildren: ['DD'],
  unclesAunts: ['UUD'],
  niecesNephews: ['UDD'],
  greatGrandparents: ['UUU'],
  greatGrandchildren: ['DDD'],
  cousins: ['UUDD'],
  greatUnclesAunts: ['UUUD'],
  greatNiecesNephews: ['UDDD'],
  greatGreatGrandparents: ['UUUU'],
  greatGreatGrandchildren: ['DDDD'],
  parentsCousins: ['UUUDD'],
  cousinsChildren: ['UUDDD'],
  secondCousins: ['UUUDDD'],
  partners: ['X'],
  parentsInLaw: ['XU'],
  siblingsInLaw: ['XUD', 'UDX'],
  childrenInLaw: ['DX']
}

/** One way to get from the focus person to a relative. */
export interface KinPath {
  group: KinGroup
  /**
   * Everyone on the way, from the focus person to the relative, both included. Siblings can be
   * linked before their parents are known: the id of their family then stands for the parent.
   */
  people: string[]
  /** The family behind each step, with its child in the steps up and down. */
  steps: Array<{ family: GraphFamily, childId: string | null }>
}

type Way = Omit<KinPath, 'group'>

/**
 * The families whose partners count as someone's parents: by blood, by adoption or not known. A
 * foster or a step family only counts when it is the only one on record, as in the other charts.
 */
function parentFamilies(index: TreeIndex, personId: string): GraphFamily[] {
  const links = (index.childFamilies.get(personId) ?? []).filter(link => link.relation !== 'foster' && link.relation !== 'step')
  if (links.length) return links.map(link => link.family)
  const primary = primaryParentFamily(index, personId)
  return primary ? [primary.family] : []
}

const partnersOf = (index: TreeIndex, family: GraphFamily) =>
  [family.partner1Id, family.partner2Id].filter((id): id is string => !!id && index.persons.has(id))

/** The partners of a family, or its own id in their place when neither is known. */
function parentsIn(index: TreeIndex, family: GraphFamily): string[] {
  const partners = partnersOf(index, family)
  return partners.length ? partners : [family.id]
}

function familiesOf(index: TreeIndex, parentId: string): GraphFamily[] {
  const family = index.families.get(parentId)
  return family ? [family] : familiesAsPartner(index, parentId)
}

/**
 * The relatives of a person, with every way to each of them. Someone related in several ways (as
 * happens after cousins marry) counts by their closest relation by blood, or by several if they are
 * equally close, and apart from that by the closest by marriage.
 */
export function kinPaths(index: TreeIndex, focusId: string): KinPath[] {
  if (!index.persons.has(focusId)) return []

  const extend = (way: Way, personId: string, family: GraphFamily, childId: string | null): Way[] =>
    way.people.includes(personId) ? [] : [{ people: [...way.people, personId], steps: [...way.steps, { family, childId }] }]
  const step: Record<string, (way: Way, from: string) => Way[]> = {
    U: (way, from) => parentFamilies(index, from).flatMap(family =>
      parentsIn(index, family).flatMap(parent => extend(way, parent, family, from))),
    D: (way, from) => familiesOf(index, from).flatMap(family =>
      childrenOf(index, family)
        .filter(child => parentFamilies(index, child).includes(family))
        .flatMap(child => extend(way, child, family, child))),
    X: (way, from) => familiesAsPartner(index, from).flatMap((family) => {
      const partner = partnerIn(family, from)
      return partner && index.persons.has(partner) ? extend(way, partner, family, null) : []
    })
  }

  // Routes share their first steps: each stretch is walked once.
  const walked = new Map<string, Way[]>([['', [{ people: [focusId], steps: [] }]]])
  const walk = (route: string): Way[] => {
    let ways = walked.get(route)
    if (!ways) {
      ways = walk(route.slice(0, -1)).flatMap(way => step[route.at(-1)!]!(way, way.people.at(-1)!))
      walked.set(route, ways)
    }
    return ways
  }

  const paths = KIN_GROUPS.flatMap(group => ROUTES[group].flatMap(route => walk(route).map(way => ({ group, ...way }))))
    .filter(path => index.persons.has(path.people.at(-1)!))
  const closest = new Map<string, number>()
  const key = (path: KinPath) => `${path.steps.every(s => s.childId) ? 'blood' : 'marriage'}:${path.people.at(-1)}`
  for (const path of paths) closest.set(key(path), Math.min(closest.get(key(path)) ?? Infinity, path.steps.length))
  return paths.filter(path => path.steps.length === closest.get(key(path)))
}

/** What each relative is to the focus person, the closest relation first. */
export function kinGroups(paths: KinPath[]): Map<string, KinGroup[]> {
  const groups = new Map<string, KinGroup[]>()
  for (const { group, people } of paths) {
    const personId = people.at(-1)!
    const known = groups.get(personId)
    if (!known) groups.set(personId, [group])
    else if (!known.includes(group)) known.push(group)
  }
  return groups
}

export interface KinSelection {
  /** The relatives in the chosen groups. */
  chosen: Set<string>
  /** They, the focus person and whoever links them, so that every child is with both parents. */
  people: Set<string>
  /** Families on the way to them, with the children the way goes through. */
  families: Map<string, Set<string>>
}

/** The relatives in some groups, and what it takes to join them to the focus person. */
export function selectKin(index: TreeIndex, focusId: string, paths: KinPath[], groups: readonly KinGroup[]): KinSelection {
  const selection: KinSelection = { chosen: new Set(), people: new Set([focusId]), families: new Map() }
  for (const { group, people, steps } of paths) {
    if (!groups.includes(group)) continue
    selection.chosen.add(people.at(-1)!)
    for (const id of people) if (index.persons.has(id)) selection.people.add(id)
    for (const { family, childId } of steps) {
      for (const id of partnersOf(index, family)) selection.people.add(id)
      const children = selection.families.get(family.id) ?? new Set()
      if (childId) children.add(childId)
      selection.families.set(family.id, children)
    }
  }
  return selection
}

/** The groups named in a URL (`?relatives=cousins,siblings`), without repeats or unknown names. */
export function parseKinGroups(value: unknown): KinGroup[] {
  const names = typeof value === 'string' ? value.split(',') : []
  return KIN_GROUPS.filter(group => names.includes(group))
}
