import { describe, expect, it } from 'vitest'
import { isSamePlace } from './places'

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

  it('compares countries, defaulting to Spain', () => {
    expect(isSamePlace({ name: 'Rosario', country: 'Argentina' }, { name: 'Rosario', country: 'España' })).toBe(false)
    expect(isSamePlace({ name: 'Astorga', country: '' }, { name: 'Astorga', country: 'España' })).toBe(true)
  })
})
