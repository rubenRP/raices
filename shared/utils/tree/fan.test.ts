import { describe, expect, it } from 'vitest'
import { fanBox, layoutFan, polar, sectorPath } from './fan'
import { buildIndex } from './graph'
import { collapseGraph } from './test-graph'

const numbers = (path: string) => (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)

describe('sectorPath', () => {
  it('starts and ends on the right radii', () => {
    const d = sectorPath(50, 100, -90, 0)
    expect(d.startsWith('M-100,0')).toBe(true)
    expect(d).toContain('A100,100 0 0 1 0,-100')
    expect(d).toContain('L0,-50')
    expect(d).toContain('A50,50 0 0 0 -50,0')
    expect(d.endsWith('Z')).toBe(true)
    expect(numbers(d).every(Number.isFinite)).toBe(true)
  })

  it('uses the large-arc flag past 180°', () => {
    expect(sectorPath(10, 20, -120, 120)).toContain('A20,20 0 1 1')
    expect(sectorPath(10, 20, -60, 60)).toContain('A20,20 0 0 1')
  })

  it('draws pies and full rings', () => {
    expect(sectorPath(0, 30, -90, 90).startsWith('M0,0L-30,0')).toBe(true)
    const ring = sectorPath(10, 30, 0, 360)
    expect(ring.match(/Z/g)).toHaveLength(2)
  })
})

describe('polar', () => {
  it('measures clockwise from 12 o’clock', () => {
    expect(polar(10, 0)).toEqual({ x: 0, y: -10 })
    expect(polar(10, 90)).toEqual({ x: 10, y: 0 })
    expect(polar(10, -90)).toEqual({ x: -10, y: 0 })
  })
})

describe('layoutFan', () => {
  it('creates 2^(g-1) sectors per ring that tile the sweep', () => {
    for (const sweep of [180, 240, 360]) {
      const layout = layoutFan(buildIndex(collapseGraph()), 'me', { generations: 5, sweep })
      for (let g = 2; g <= 5; g++) {
        const ring = layout.sectors.filter(s => s.generation === g)
        expect(ring).toHaveLength(2 ** (g - 1))
        expect(ring[0]!.startAngle).toBeCloseTo(-sweep / 2)
        expect(ring[ring.length - 1]!.endAngle).toBeCloseTo(sweep / 2)
        for (let i = 1; i < ring.length; i++) expect(ring[i]!.startAngle).toBeCloseTo(ring[i - 1]!.endAngle)
        expect(new Set(ring.map(s => s.innerRadius)).size).toBe(1)
      }
    }
  })

  it('maps people by ahnentafel number, fathers first', () => {
    const layout = layoutFan(buildIndex(collapseGraph()), 'me', { generations: 4, sweep: 240 })
    const byNumber = new Map(layout.sectors.map(s => [s.number, s]))
    expect(layout.center.personId).toBe('me')
    expect(byNumber.get(2)!.personId).toBe('dad')
    expect(byNumber.get(3)!.personId).toBe('mom')
    expect(byNumber.get(2)!.startAngle).toBeLessThan(byNumber.get(3)!.startAngle)
    expect(byNumber.get(8)!.personId).toBeNull()
    expect(byNumber.get(12)!.repeated).toBe(true)
    expect(byNumber.get(12)!.firstNumber).toBe(10)
  })

  it('keeps labels upright and inside their sector', () => {
    const layout = layoutFan(buildIndex(collapseGraph()), 'me', { generations: 7, sweep: 360 })
    for (const s of layout.sectors) {
      expect(s.label.rotate).toBeGreaterThan(-90)
      expect(s.label.rotate).toBeLessThanOrEqual(90)
      const radius = Math.hypot(s.label.x, s.label.y)
      expect(radius).toBeGreaterThan(s.innerRadius)
      expect(radius).toBeLessThan(s.outerRadius)
      expect(s.label.maxWidth).toBeGreaterThan(0)
    }
    expect(layout.sectors.find(s => s.generation === 2)!.label.mode).toBe('tangential')
    expect(layout.sectors.find(s => s.generation === 7)!.label.mode).toBe('radial')
  })

  it('boxes the drawing', () => {
    expect(fanBox(100, 360)).toEqual({ x: -100, y: -100, width: 200, height: 200 })
    expect(fanBox(100, 180)).toEqual({ x: -100, y: -100, width: 200, height: 100 })
    const box = fanBox(100, 240)
    expect(box.y).toBe(-100)
    expect(box.y + box.height).toBeCloseTo(50)
  })
})
