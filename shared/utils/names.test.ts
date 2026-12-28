import { describe, expect, it } from 'vitest'
import { compareByName, displayName, initials } from './names'

const manuel = { givenNames: 'Manuel', surname1: 'García', surname2: 'Álvarez' }

describe('names', () => {
  it('builds display names', () => {
    expect(displayName(manuel)).toBe('Manuel García Álvarez')
    expect(displayName({ givenNames: ' ', surname1: '', surname2: '' })).toBe('Sin nombre')
    expect(displayName(null)).toBe('Desconocido')
  })

  it('builds initials', () => {
    expect(initials(manuel)).toBe('MG')
  })

  it('sorts by surname', () => {
    const list = [manuel, { givenNames: 'Ana', surname1: 'Álvarez', surname2: 'Rodríguez' }]
    expect(list.sort(compareByName).map(p => p.givenNames)).toEqual(['Ana', 'Manuel'])
  })
})
