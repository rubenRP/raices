/** Builders for small graphs used by the tree layout tests. Not imported by the app. */
import type { ChildRelation, Sex } from '../../constants/domain'
import type { Graph, GraphFamily, PersonSummary } from '../../types/api'

export function person(id: string, sex: Sex = 'unknown', birthYear?: number): PersonSummary {
  return {
    id,
    givenNames: id,
    surname1: '',
    surname2: '',
    nickname: null,
    sex,
    living: false,
    photoMediaId: null,
    photoRegion: null,
    birth: birthYear ? { type: 'birth', date: { qualifier: 'exact', start: { year: birthYear } }, placeName: null } : null,
    death: null,
    occupation: null
  }
}

export function family(id: string, partner1Id: string | null, partner2Id: string | null, children: Array<string | [string, ChildRelation]> = []): GraphFamily {
  return {
    id,
    kind: 'marriage',
    partner1Id,
    partner2Id,
    children: children.map((c, i) => Array.isArray(c)
      ? { childId: c[0], relation: c[1], sortOrder: i }
      : { childId: c, relation: 'biological', sortOrder: i })
  }
}

export function graph(persons: PersonSummary[], families: GraphFamily[]): Graph {
  return { persons, families }
}

/**
 * Three generations above "me" plus pedigree collapse: my paternal grandmother (gm1) and my
 * maternal grandfather (gf2) are siblings, so great-grandparents ggf/ggm appear twice.
 *
 *            ggf ─┬─ ggm
 *          ┌──────┴──────┐
 *   gf1 ─┬─ gm1        gf2 ─┬─ gm2
 *        dad      ─┬─      mom
 *                  me ─┬─ wife
 *                 kid1   kid2
 */
export function collapseGraph(): Graph {
  return graph(
    [
      person('me', 'male', 1980), person('wife', 'female', 1982),
      person('kid1', 'female', 2010), person('kid2', 'male', 2012),
      person('dad', 'male', 1950), person('mom', 'female', 1952),
      person('gf1', 'male', 1920), person('gm1', 'female', 1922),
      person('gf2', 'male', 1924), person('gm2', 'female', 1926),
      person('ggf', 'male', 1890), person('ggm', 'female', 1892)
    ],
    [
      family('f-me', 'me', 'wife', ['kid1', 'kid2']),
      family('f-parents', 'dad', 'mom', ['me']),
      family('f-pat', 'gf1', 'gm1', ['dad']),
      family('f-mat', 'gf2', 'gm2', ['mom']),
      family('f-gg', 'ggf', 'ggm', ['gm1', 'gf2'])
    ]
  )
}
