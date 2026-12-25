import { describe, expect, it } from 'vitest'
import type { ChildRelation, KinGroup } from '../../constants/domain'
import { KIN_GROUPS } from '../../constants/domain'
import type { Graph } from '../../types/api'
import { buildIndex, subgraph } from './graph'
import { kinGroups, kinPaths, parseKinGroups, selectKin } from './kin'
import { collapseGraph, family, graph, person } from './test-graph'
import { kinLabel } from './view'

/** A graph from its families alone, everyone of unknown sex. */
function graphOf(families: Graph['families']): Graph {
  const ids = new Set(families.flatMap(f => [f.partner1Id, f.partner2Id, ...f.children.map(c => c.childId)]).filter(id => id !== null))
  return graph([...ids].map(id => person(id)), families)
}

const relationsOf = (g: Graph, focusId = 'me') => Object.fromEntries(kinGroups(kinPaths(buildIndex(g), focusId)))

function select(g: Graph, groups: KinGroup[], focusId = 'me') {
  const index = buildIndex(g)
  return selectKin(index, focusId, kinPaths(index, focusId), groups)
}

/** Every relation once, on the father's side. */
const extended = () => graphOf([
  family('f4', 'gggf', 'gggm', ['ggf']),
  family('f3', 'ggf', 'ggm', ['gf', 'gu']),
  family('f2', 'gf', 'gm', ['dad', 'uncle']),
  family('f1', 'dad', 'mom', ['me', 'sis']),
  family('f-gu', 'gu', 'gu-wife', ['gu-son']),
  family('f-gu2', 'gu-son', null, ['second']),
  family('f-uncle', 'uncle', 'uncle-wife', ['cousin']),
  family('f-cousin', 'cousin', null, ['cousin-son']),
  family('f-sis', 'sis', 'sis-husband', ['nephew']),
  family('f-nephew', 'nephew', null, ['grandnephew']),
  family('f0', 'me', 'wife', ['kid']),
  family('f-wife', 'wife-dad', 'wife-mom', ['wife', 'wife-sis']),
  family('f-kid', 'kid', 'kid-wife', ['grandkid']),
  family('f-grandkid', 'grandkid', null, ['ggkid']),
  family('f-ggkid', 'ggkid', null, ['gggkid'])
])

describe('kinGroups', () => {
  it('names every relation', () => {
    expect(relationsOf(extended())).toEqual({
      'dad': ['parents'],
      'mom': ['parents'],
      'kid': ['children'],
      'sis': ['siblings'],
      'gf': ['grandparents'],
      'gm': ['grandparents'],
      'grandkid': ['grandchildren'],
      'uncle': ['unclesAunts'],
      'nephew': ['niecesNephews'],
      'ggf': ['greatGrandparents'],
      'ggm': ['greatGrandparents'],
      'ggkid': ['greatGrandchildren'],
      'cousin': ['cousins'],
      'gu': ['greatUnclesAunts'],
      'grandnephew': ['greatNiecesNephews'],
      'gggf': ['greatGreatGrandparents'],
      'gggm': ['greatGreatGrandparents'],
      'gggkid': ['greatGreatGrandchildren'],
      'gu-son': ['parentsCousins'],
      'cousin-son': ['cousinsChildren'],
      'second': ['secondCousins'],
      'wife': ['partners'],
      'wife-dad': ['parentsInLaw'],
      'wife-mom': ['parentsInLaw'],
      'wife-sis': ['siblingsInLaw'],
      'sis-husband': ['siblingsInLaw'],
      'kid-wife': ['childrenInLaw']
    })
  })

  it('counts half-siblings as siblings, and the other parent of theirs as nothing', () => {
    const g = graphOf([family('f1', 'dad', 'mom', ['me']), family('f2', 'dad', 'second-wife', ['half'])])
    expect(relationsOf(g)).toEqual({ dad: ['parents'], mom: ['parents'], half: ['siblings'] })
  })

  it('follows siblings linked before their parents are known', () => {
    const g = graphOf([family('f1', 'dad', null, ['me']), family('f2', null, null, ['dad', 'uncle']), family('f3', 'uncle', null, ['cousin'])])
    expect(relationsOf(g)).toEqual({ dad: ['parents'], uncle: ['unclesAunts'], cousin: ['cousins'] })
  })

  it('keeps the closest relation by blood, apart from the one by marriage', () => {
    // dad and mom are first cousins, so by blood mom is also his father's cousin and sis his second cousin.
    const g = collapseGraph()
    g.persons.push(person('sis'))
    g.families.find(f => f.id === 'f-parents')!.children.push({ childId: 'sis', relation: 'biological', sortOrder: 1 })
    expect(relationsOf(g)).toMatchObject({ mom: ['parents'], sis: ['siblings'], gm1: ['grandparents'], ggf: ['greatGrandparents'] })

    expect(relationsOf(g, 'dad')).toMatchObject({ mom: ['cousins', 'partners'], gf2: ['unclesAunts', 'parentsInLaw'] })
  })

  it.each<[ChildRelation, boolean]>([['adopted', true], ['unknown', true], ['foster', false], ['step', false]])('counts %s parents besides the biological ones: %s', (relation, counted) => {
    const g = graphOf([family('bio', 'dad', 'mom', ['me']), family('other', 'other', null, [['me', relation], 'other-kid'])])
    const relations = relationsOf(g)
    expect(relations.other).toEqual(counted ? ['parents'] : undefined)
    expect(relations['other-kid']).toEqual(counted ? ['siblings'] : undefined)
    // The same seen from the other end.
    expect(relationsOf(g, 'other').me).toEqual(counted ? ['children'] : undefined)
  })

  it('counts a foster or step family when there is no other', () => {
    expect(relationsOf(graphOf([family('f', 'carer', null, [['me', 'foster']])]))).toEqual({ carer: ['parents'] })
  })

  it('survives cycles in bad data and unknown people', () => {
    const g = graphOf([family('f1', 'b', null, ['me']), family('f2', 'me', null, ['b'])])
    expect(relationsOf(g)).toEqual({ b: ['parents', 'children'] })
    expect(kinPaths(buildIndex(g), 'nobody')).toEqual([])
  })
})

describe('selectKin', () => {
  it('brings whoever links the chosen relatives, with both parents of each child', () => {
    const { chosen, people, families } = select(extended(), ['cousins'])
    expect([...chosen]).toEqual(['cousin'])
    expect([...people].sort()).toEqual(['cousin', 'dad', 'gf', 'gm', 'me', 'mom', 'uncle', 'uncle-wife'])
    expect(Object.fromEntries([...families].map(([id, children]) => [id, [...children]]))).toEqual({
      'f1': ['me'], 'f2': ['dad', 'uncle'], 'f-uncle': ['cousin']
    })
  })

  it('leaves out the ids that stand for unknown parents', () => {
    const g = graphOf([family('f1', null, null, ['me', 'sis'])])
    const { people, families } = select(g, ['siblings'])
    expect([...people].sort()).toEqual(['me', 'sis'])
    expect([...families.keys()]).toEqual(['f1'])
  })

  it('is only the focus person when nobody matches', () => {
    const { chosen, people } = select(extended(), ['siblings'], 'wife-dad')
    expect(chosen.size).toBe(0)
    expect([...people]).toEqual(['wife-dad'])
  })

  it.each(KIN_GROUPS)('makes a tree in one piece with %s', (group) => {
    const index = buildIndex(extended())
    const { people } = select(extended(), [group])
    const { families } = subgraph(index, people)
    const reached = new Set(['me'])
    for (let size = 0; size !== reached.size;) {
      size = reached.size
      for (const f of families) {
        const ids = [f.partner1Id, f.partner2Id, ...f.children.map(c => c.childId)].filter(id => id !== null)
        if (ids.some(id => reached.has(id))) ids.forEach(id => reached.add(id))
      }
    }
    expect(reached).toEqual(people)
  })
})

describe('parseKinGroups', () => {
  it('reads known groups, once and in order', () => {
    expect(parseKinGroups('cousins,parents,nonsense,cousins')).toEqual(['parents', 'cousins'])
    expect(parseKinGroups('')).toEqual([])
    expect(parseKinGroups(undefined)).toEqual([])
    expect(parseKinGroups(['cousins'])).toEqual([])
  })
})

describe('kinLabel', () => {
  it('follows the sex and the language, and lists every relation', () => {
    expect(kinLabel(['greatUnclesAunts'], 'female', 'es')).toBe('tía abuela')
    expect(kinLabel(['greatUnclesAunts'], 'unknown', 'en')).toBe('great-uncle or great-aunt')
    expect(kinLabel(['cousins', 'partners'], 'female', 'es')).toBe('prima, pareja')
  })
})
