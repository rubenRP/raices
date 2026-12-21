import { describe, expect, it } from 'vitest'
import { isDefaultCountry, isSamePlace, resolveDefaultCountry } from './places'

describe('isSamePlace', () => {
  const village = { name: 'San Andrés de las Puentes', municipality: 'Torre del Bierzo', province: 'León', country: 'España' }

  it('ignores accents and case', () => {
    expect(isSamePlace(village, { ...village, name: 'san andres de las puentes' })).toBe(true)
  })

  it('matches a place saved by hand with only its name', () => {
    expect(isSamePlace({ name: 'San Andrés de las Puentes', country: 'España' }, village)).toBe(true)
  })

  it('tells apart homonyms in different municipalities or provinces', () => {
    expect(isSamePlace(village, { ...village, municipality: 'Salas', province: 'Asturias' })).toBe(false)
    expect(isSamePlace(village, { ...village, municipality: null, province: 'Asturias' })).toBe(false)
  })

  it('treats a village and its municipality of the same name as one place', () => {
    const town = { name: 'Torre del Bierzo', municipality: 'Torre del Bierzo', province: 'León', country: 'España' }
    expect(isSamePlace(town, { ...town, municipality: null })).toBe(true)
  })

  it('compares countries, a blank one standing for the default country', () => {
    expect(isSamePlace({ name: 'Rosario', country: 'Argentina' }, { name: 'Rosario', country: 'España' })).toBe(false)
    expect(isSamePlace({ name: 'Astorga', country: '' }, { name: 'Astorga', country: 'España' }, 'España')).toBe(true)
    expect(isSamePlace({ name: 'Rosario', country: '' }, { name: 'Rosario', country: 'Argentina' }, 'España')).toBe(false)
    expect(isSamePlace({ name: 'Rosario', country: '' }, { name: 'Rosario', country: 'Argentina' })).toBe(true)
  })
})

describe('default country', () => {
  it('follows the language until the user sets one', () => {
    expect(resolveDefaultCountry(null, 'es')).toBe('España')
    expect(resolveDefaultCountry(undefined, 'en')).toBe('')
    expect(resolveDefaultCountry('Argentina', 'es')).toBe('Argentina')
    expect(resolveDefaultCountry('', 'es')).toBe('')
  })

  it('leaves out blank and default countries', () => {
    expect(isDefaultCountry('', 'España')).toBe(true)
    expect(isDefaultCountry('espana', 'España')).toBe(true)
    expect(isDefaultCountry('Argentina', 'España')).toBe(false)
    expect(isDefaultCountry('España', '')).toBe(false)
  })
})
