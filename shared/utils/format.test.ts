import { describe, expect, it } from 'vitest'
import { formatBytes, joinList, lifeSpan, vitalLine } from './format'

const v = (year: number, qualifier: 'exact' | 'about' | 'before' = 'exact') => ({ type: 'birth' as const, date: { qualifier, start: { year } }, placeName: null })

describe('lifeSpan', () => {
  it('formats known spans', () => {
    expect(lifeSpan({ birth: v(1730), death: v(1790), living: false })).toBe('1730 – 1790')
    expect(lifeSpan({ birth: v(1750, 'about'), death: null, living: false })).toBe('h. 1750 – ?')
    expect(lifeSpan({ birth: null, death: v(1802, 'before'), living: false })).toBe('? – ant. 1802')
  })

  it('handles living people and unknowns', () => {
    expect(lifeSpan({ birth: v(1980), death: null, living: true })).toBe('1980 –')
    expect(lifeSpan({ birth: null, death: null, living: true })).toBe('Vive')
    expect(lifeSpan({ birth: null, death: null, living: false })).toBe('')
  })
})

describe('vitalLine', () => {
  it('joins date and place', () => {
    expect(vitalLine({ type: 'birth', date: { qualifier: 'exact', start: { year: 1890, month: 3, day: 12 } }, placeName: 'Astorga' })).toBe('12 mar 1890, Astorga')
    expect(vitalLine(null)).toBe('')
  })
})

describe('formatBytes', () => {
  it('uses Spanish decimals', () => {
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(2048)).toBe('2 KB')
    expect(formatBytes(5 * 1024 * 1024 + 300_000)).toBe('5,3 MB')
  })
})

describe('isBrowserImage', () => {
  it('accepts web image types and rejects TIFF and SVG', async () => {
    const { isBrowserImage } = await import('./format')
    expect(isBrowserImage('image/jpeg')).toBe(true)
    expect(isBrowserImage('image/tiff')).toBe(false)
    expect(isBrowserImage('image/svg+xml')).toBe(false)
    expect(isBrowserImage('application/pdf')).toBe(false)
  })
})

describe('English text', () => {
  it('writes life spans, sizes and lists in English', () => {
    expect(lifeSpan({ birth: v(1750, 'about'), death: v(1802, 'before'), living: false }, 'en')).toBe('abt. 1750 – bef. 1802')
    expect(lifeSpan({ birth: null, death: null, living: true }, 'en')).toBe('Living')
    expect(formatBytes(1.5 * 1024 * 1024, 'en')).toBe('1.5 MB')
    expect(formatBytes(1.5 * 1024 * 1024, 'es')).toBe('1,5 MB')
  })

  it('joins lists in each language', () => {
    expect(joinList(['Ana'], 'es')).toBe('Ana')
    expect(joinList(['Ana', 'Juan', 'Rosa'], 'es')).toBe('Ana, Juan y Rosa')
    expect(joinList(['Ana', 'Juan', 'Rosa'], 'en')).toBe('Ana, Juan and Rosa')
    expect(joinList(['Ana', 'Juan', 'Rosa', 'Pedro'], 'es', 3)).toBe('Ana, Juan y 2 más')
    expect(joinList(['Ana', 'Juan', 'Rosa', 'Pedro'], 'en', 3)).toBe('Ana, Juan and 2 more')
  })
})
