import { describe, expect, it } from 'vitest'
import { markMatches, matchedOtherName, matchesPerson, matchesText, searchExcerpt, searchWords, sortByWordStart } from './search'

const manuel = { givenNames: 'Manuel', surname1: 'García', surname2: 'Núñez', nickname: 'Manolo', otherNames: ['Emmanuel Garzía', 'Manuel Núñez'] }

describe('searchWords', () => {
  it('folds accents and case, and ignores extra spaces', () => {
    expect(searchWords('  Núñez   JOSÉ ')).toEqual(['nunez', 'jose'])
    expect(searchWords('  ')).toEqual([])
  })
})

describe('matchesText', () => {
  it('finds every word in any order, with or without accents on either side', () => {
    expect(matchesText(['Libro 3 de bautismos', 'Lalín'], 'lalin bautismos')).toBe(true)
    expect(matchesText(['Libro 3 de bautismos', 'Lalin'], 'Lalín')).toBe(true)
    expect(matchesText(['Libro 3 de bautismos'], 'libro defunciones')).toBe(false)
  })

  it('matches everything without a query, and copes with missing texts', () => {
    expect(matchesText([null, undefined], ' ')).toBe(true)
    expect(matchesText([null, undefined], 'a')).toBe(false)
  })

  it('finds accents typed or stored as separate marks', () => {
    expect(matchesText(['García'.normalize('NFD')], 'García'.normalize('NFC'))).toBe(true)
  })
})

describe('matchesPerson', () => {
  it('finds people by their names, nickname and other names', () => {
    expect(matchesPerson(manuel, 'nunez manuel')).toBe(true)
    expect(matchesPerson(manuel, 'manolo')).toBe(true)
    expect(matchesPerson(manuel, 'garzia')).toBe(true)
    expect(matchesPerson(manuel, 'garcia ana')).toBe(false)
  })

  it('searches the extra texts too', () => {
    expect(matchesPerson(manuel, 'garcia 1850', ['1850–1910'])).toBe(true)
  })
})

describe('matchedOtherName', () => {
  it('gives the other name only when the own one is not enough', () => {
    expect(matchedOtherName(manuel, 'garzia')).toBe('Emmanuel Garzía')
    expect(matchedOtherName(manuel, 'garzia nunez')).toBe('Emmanuel Garzía')
    expect(matchedOtherName(manuel, 'garcia')).toBeNull()
    expect(matchedOtherName(manuel, '1850')).toBeNull()
    expect(matchedOtherName({ ...manuel, otherNames: undefined }, 'garzia')).toBeNull()
  })
})

describe('sortByWordStart', () => {
  it('puts first the names that start with what was typed, and keeps the order otherwise', () => {
    const names = ['Juana Abad', 'Mariana Ríos', 'Ana Pérez', 'Pedro (Ánax)']
    expect(sortByWordStart(names, name => name, 'ana')).toEqual(['Ana Pérez', 'Pedro (Ánax)', 'Juana Abad', 'Mariana Ríos'])
    expect(sortByWordStart(names, name => name, '')).toEqual(names)
  })
})

describe('markMatches', () => {
  it('marks the original text, accents included', () => {
    expect(markMatches('José García', 'garcia jose')).toBe('<mark>José</mark> <mark>García</mark>')
  })

  it('marks text whose accents are separate marks', () => {
    const text = 'José García'.normalize('NFD')
    expect(markMatches(text, 'jose').normalize('NFC')).toBe('<mark>José</mark> García')
  })

  it('escapes what is in the text and in the query', () => {
    expect(markMatches('<img src=x onerror="a"> & b', 'img')).toBe('&lt;<mark>img</mark> src=x onerror=&quot;a&quot;&gt; &amp; b')
    expect(markMatches('a <b> c', '<b>')).toBe('a <mark>&lt;b&gt;</mark> c')
  })

  it('joins words that overlap', () => {
    expect(markMatches('bautismos', 'bautismo tismos')).toBe('<mark>bautismo</mark><mark>s</mark>')
    expect(markMatches('bautismos', 'bautismos tis')).toBe('<mark>bautismos</mark>')
  })
})

describe('searchExcerpt', () => {
  const filler = 'Palabras de relleno que no dicen nada. '.repeat(20)

  it('gives a short text whole, on one line', () => {
    expect(searchExcerpt('hijo de Juan,\n  labrador', 'LABRADOR')).toBe('hijo de Juan, labrador')
  })

  it('cuts a long text around the match, by whole words', () => {
    const excerpt = searchExcerpt(`${filler}su padre Juan, labrador y vecino. ${filler}`, 'labrador')!
    expect(excerpt).toMatch(/^…\S.*labrador.*…$/)
    expect(excerpt.length).toBeLessThanOrEqual(142)
    expect(`${filler}su padre Juan, labrador y vecino. ${filler}`).toContain(excerpt.slice(1, -1))
  })

  it('prefers the part where more of the words are together', () => {
    const excerpt = searchExcerpt(`Juan. ${filler}Aquí Juan Núñez, labrador. ${filler}`, 'juan nunez labrador')!
    expect(excerpt).toContain('Aquí Juan Núñez, labrador.')
  })

  it('shows the match at the very end, and one longer than the excerpt', () => {
    expect(searchExcerpt(`${filler}fin`, 'fin')).toMatch(/^….*fin$/)
    expect(searchExcerpt('x'.repeat(300), 'xx', 50)).toHaveLength(51)
  })

  it('is null when there is nothing to show', () => {
    expect(searchExcerpt(null, 'a')).toBeNull()
    expect(searchExcerpt('nada', 'labrador')).toBeNull()
  })
})
