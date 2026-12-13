import { describe, expect, it } from 'vitest'
import { formatBytes, lifeSpan, vitalLine } from './format'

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
