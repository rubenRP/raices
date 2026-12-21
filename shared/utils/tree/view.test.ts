import { describe, expect, it } from 'vitest'
import type { EventView } from '../../types/api'
import { buildIndex } from './graph'
import { collapseGraph } from './test-graph'
import { binOf, centuryOf, filterEvents, groupByCentury, placeMarkers, scopePeople, toRoman, yearBins } from './timeline'
import { bestInk, contrastRatio, fitMeasured, fitName, fitText, generationLabel, resolveFocus } from './view'

function event(id: string, partial: Partial<EventView> = {}): EventView {
  return {
    id,
    type: 'birth',
    value: null,
    date: null,
    dateSort: null,
    placeId: null,
    place: null,
    familyId: null,
    familyPartnerIds: [],
    description: null,
    notes: null,
    participants: [],
    citationCount: 0,
    mediaCount: 0,
    ...partial
  }
}

const dated = (year: number) => ({ date: { qualifier: 'exact' as const, start: { year } }, dateSort: year * 10000 })
const place = (id: string, latitude: number | null = 42.5, longitude: number | null = -6.3) => ({ id, name: id, municipality: null, province: null, latitude, longitude })
const principal = (personId: string) => ({ id: `p-${personId}`, personId, role: 'principal' as const, note: null, name: personId })

describe('resolveFocus', () => {
  const index = buildIndex(collapseGraph())
  it('prefers the requested person, then home, then the first', () => {
    expect(resolveFocus(index, 'dad', 'me')).toBe('dad')
    expect(resolveFocus(index, 'missing', 'mom')).toBe('mom')
    expect(resolveFocus(index, undefined, null)).toBe('me')
    expect(resolveFocus(buildIndex({ persons: [], families: [] }), 'x', 'y')).toBeNull()
  })
})

describe('fitText', () => {
  it('keeps short text and ellipsizes long text', () => {
    expect(fitText('Ana', 100, 12)).toBe('Ana')
    const fitted = fitText('María de los Dolores Fernández', 80, 12)
    expect(fitted.endsWith('…')).toBe(true)
    expect(fitted.length).toBeLessThanOrEqual(Math.floor(80 / (12 * 0.56)))
    expect(fitText('Largo', 5, 12)).toBe('')
  })
})

describe('fitMeasured', () => {
  // 1 px per character per pixel of font size, so widths are easy to reason about.
  const measure = (text: string, size: number) => text.length * size

  it('keeps text that fits and cuts the rest to the longest prefix that fits with its ellipsis', () => {
    expect(fitMeasured('  Ana ', 30, 10, 400, measure)).toBe('Ana')
    expect(fitMeasured('San Andrés', 60, 10, 400, measure)).toBe('San A…')
    // No space left before the ellipsis.
    expect(fitMeasured('San Andrés', 50, 10, 400, measure)).toBe('San…')
    expect(fitMeasured('Largo', 15, 10, 400, measure)).toBe('')
  })
})

describe('fitName', () => {
  const measure = (text: string, size: number) => text.length * size
  const person = { givenNames: 'Manuel María', surname1: 'Fernández', surname2: 'Varela' }
  const options = { fontSize: 10, minSize: 8, fontWeight: 600 }

  it('uses one line when the whole name fits', () => {
    expect(fitName(person, 290, measure, options)).toEqual({ lines: ['Manuel María Fernández Varela'], fontSize: 10 })
  })

  it('puts the surnames on a second line rather than cutting them', () => {
    expect(fitName(person, 160, measure, options)).toEqual({ lines: ['Manuel María', 'Fernández Varela'], fontSize: 10 })
  })

  it('shrinks the type before cutting, and cuts only below the minimum size', () => {
    expect(fitName(person, 144, measure, options)).toEqual({ lines: ['Manuel María', 'Fernández Varela'], fontSize: 9 })
    expect(fitName(person, 80, measure, options)).toEqual({ lines: ['Manuel Ma…', 'Fernández…'], fontSize: 8 })
  })

  it('handles a name without surnames or given names', () => {
    expect(fitName({ givenNames: '', surname1: '', surname2: '' }, 200, measure, options).lines).toEqual(['Sin nombre'])
    expect(fitName({ givenNames: 'Ramona', surname1: '', surname2: '' }, 40, measure, options).lines).toEqual(['Ramo…'])
  })
})

describe('contrast helpers', () => {
  it('picks the readable ink', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21)
    expect(bestInk('#3C522D', '#1E1A16', '#FBF8F2')).toBe('#FBF8F2')
    expect(bestInk('#9DB883', '#1E1A16', '#FBF8F2')).toBe('#1E1A16')
  })
})

describe('timeline', () => {
  const index = buildIndex(collapseGraph())

  it('scopes people by ancestry', () => {
    expect(scopePeople(index, 'me', 'all')).toBeNull()
    expect([...scopePeople(index, 'me', 'person')!]).toEqual(['me'])
    expect(scopePeople(index, 'me', 'ancestors')!.has('ggf')).toBe(true)
    expect(scopePeople(index, 'me', 'ancestors')!.has('kid1')).toBe(false)
    expect(scopePeople(index, 'me', 'descendants')!.has('kid1')).toBe(true)
  })

  it('filters by protagonists, couples, roles and types', () => {
    const events = [
      event('a', { participants: [principal('me')] }),
      event('b', { type: 'marriage', familyPartnerIds: ['dad', 'mom'] }),
      event('c', { type: 'baptism', participants: [principal('kid1'), { ...principal('me'), role: 'godparent' }] }),
      event('d', { participants: [principal('stranger')] })
    ]
    const people = new Set(['me', 'dad'])
    expect(filterEvents(events, people).map(e => e.id)).toEqual(['a', 'b'])
    expect(filterEvents(events, people, { anyRoleFor: 'me' }).map(e => e.id)).toEqual(['a', 'b', 'c'])
    expect(filterEvents(events, null, { types: ['marriage'] }).map(e => e.id)).toEqual(['b'])
  })

  it('groups by century and year with undated last', () => {
    const groups = groupByCentury([
      event('x'),
      event('b', dated(1801)),
      event('a', dated(1750)),
      event('a2', dated(1750)),
      event('c', dated(1800))
    ])
    expect(groups.map(g => g.label)).toEqual(['Siglo XVIII', 'Siglo XIX', 'Sin fecha'])
    expect(groups[0]!.years.map(y => [y.year, y.events.length])).toEqual([[1750, 2], [1800, 1]])
    expect(groups[2]!.undated.map(e => e.id)).toEqual(['x'])
  })

  it('converts centuries to roman numerals', () => {
    expect(centuryOf(1700)).toBe(17)
    expect(centuryOf(1701)).toBe(18)
    expect(toRoman(18)).toBe('XVIII')
    expect(toRoman(21)).toBe('XXI')
    expect(toRoman(14)).toBe('XIV')
  })

  it('aggregates markers per place and counts unmapped events', () => {
    const { markers, unmapped, placeless } = placeMarkers([
      event('a', { ...dated(1800), place: place('p1') }),
      event('b', { ...dated(1750), place: place('p1') }),
      event('c', { place: place('p2', null, null) }),
      event('d')
    ])
    expect(unmapped).toBe(1)
    expect(placeless).toBe(1)
    expect(markers).toHaveLength(1)
    expect(markers[0]!.events).toHaveLength(2)
    expect(markers[0]!.earliestYear).toBe(1750)
  })

  it('bins years', () => {
    const bins = yearBins([1700, 1800, 1900], 4)
    expect(bins).toEqual([1700, 1750, 1800, 1850])
    expect(binOf(1700, bins)).toBe(0)
    expect(binOf(1799, bins)).toBe(1)
    expect(binOf(1900, bins)).toBe(3)
    expect(yearBins([], 4)).toEqual([])
    expect(yearBins([1800, 1800], 4)).toEqual([1800])
  })
})

describe('kinship labels', () => {
  it('names ancestors by side and generation', async () => {
    const { ancestorLabel } = await import('./view')
    expect(ancestorLabel(2, 'male')).toBe('padre')
    expect(ancestorLabel(3, 'female')).toBe('madre')
    expect(ancestorLabel(4, 'male')).toBe('abuelo paterno')
    expect(ancestorLabel(5, 'female')).toBe('abuela paterna')
    expect(ancestorLabel(6, 'male')).toBe('abuelo materno')
    expect(ancestorLabel(7, 'female')).toBe('abuela materna')
    expect(ancestorLabel(8, 'male')).toBe('bisabuelo paterno')
    expect(ancestorLabel(15, 'female')).toBe('bisabuela materna')
    expect(ancestorLabel(16, 'unknown')).toBe('tatarabuelo/a paterno')
    expect(ancestorLabel(40, 'male')).toBe('trastatarabuelo paterno')
    expect(ancestorLabel(64, 'female')).toBe('antepasada paterna (6.ª generación)')
  })

  it('names descendants', async () => {
    const { descendantLabel } = await import('./view')
    expect(descendantLabel(1, 'female')).toBe('hija')
    expect(descendantLabel(2, 'male')).toBe('nieto')
    expect(descendantLabel(3, 'unknown')).toBe('bisnieto/a')
    expect(descendantLabel(6, 'male')).toBe('descendiente (6.ª generación)')
  })
})

describe('generationLabel', () => {
  it('names generations of ancestors in Spanish', () => {
    expect(generationLabel(2)).toBe('Padres')
    expect(generationLabel(4)).toBe('Bisabuelos')
    expect(generationLabel(5)).toBe('Tatarabuelos')
    expect(generationLabel(9)).toBe('8.ª generación')
  })
})

describe('English kinship labels', () => {
  it('names ancestors, descendants and generations', async () => {
    const { ancestorLabel, descendantLabel } = await import('./view')
    expect(ancestorLabel(2, 'male', 'en')).toBe('father')
    expect(ancestorLabel(5, 'female', 'en')).toBe('paternal grandmother')
    expect(ancestorLabel(12, 'male', 'en')).toBe('maternal great-grandfather')
    expect(ancestorLabel(16, 'unknown', 'en')).toBe('paternal 2nd great-grandparent')
    expect(ancestorLabel(64, 'female', 'en')).toBe('paternal 4th great-grandmother')
    expect(descendantLabel(1, 'female', 'en')).toBe('daughter')
    expect(descendantLabel(3, 'unknown', 'en')).toBe('great-grandchild')
    expect(descendantLabel(5, 'male', 'en')).toBe('3rd great-grandson')
    expect(generationLabel(2, 'en')).toBe('Parents')
    expect(generationLabel(4, 'en')).toBe('Great-grandparents')
    expect(generationLabel(5, 'en')).toBe('2nd great-grandparents')
    expect(generationLabel(13, 'en')).toBe('10th great-grandparents')
  })
})
