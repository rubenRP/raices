/**
 * Fan chart geometry. The focus person sits in the centre and each generation of ancestors is a
 * ring split into 2^(g-1) sectors, fathers before mothers, clockwise from the left end of the fan.
 *
 * Angles are in degrees, measured clockwise from 12 o'clock, centred on 0: a 240° fan spans
 * -120°…120°. SVG coordinates: x to the right, y down, origin at the centre of the fan.
 */
import { ahnentafel, type TreeIndex } from './graph'

export interface FanOptions {
  /** Rings including the centre (2 = focus and parents). */
  generations: number
  /** Total angle of the fan: 180, 240 or 360. */
  sweep: number
  /** Radius of the centre disc. */
  centerRadius?: number
  /** Width of each ring, by ring index (1 = parents). Defaults narrow towards the outside. */
  ringWidth?: (ring: number) => number
}

export type LabelMode = 'tangential' | 'radial'

export interface FanSector {
  number: number
  generation: number
  personId: string | null
  repeated: boolean
  firstNumber: number | null
  startAngle: number
  endAngle: number
  innerRadius: number
  outerRadius: number
  path: string
  label: {
    x: number
    y: number
    rotate: number
    mode: LabelMode
    /** Room for the text along its baseline. */
    maxWidth: number
    /** Room across the baseline (lines of text). */
    maxHeight: number
  }
}

export interface FanLayout {
  center: { path: string, radius: number, personId: string | null, labelY: number }
  sectors: FanSector[]
  /** Tight box around the drawing, for the SVG viewBox. */
  box: { x: number, y: number, width: number, height: number }
  outerRadius: number
}

const rad = (deg: number) => (deg * Math.PI) / 180
const r = (n: number) => Math.round(n * 100) / 100 || 0

export function polar(radius: number, angle: number): { x: number, y: number } {
  return { x: r(radius * Math.sin(rad(angle))), y: r(-radius * Math.cos(rad(angle))) }
}

/** SVG path of an annular sector (a pie slice when innerRadius is 0). */
export function sectorPath(innerRadius: number, outerRadius: number, startAngle: number, endAngle: number): string {
  const span = endAngle - startAngle
  if (span >= 359.999) {
    // Full ring: two half arcs each way.
    const o1 = polar(outerRadius, 0)
    const o2 = polar(outerRadius, 180)
    const outer = `M${o1.x},${o1.y}A${outerRadius},${outerRadius} 0 1 1 ${o2.x},${o2.y}A${outerRadius},${outerRadius} 0 1 1 ${o1.x},${o1.y}Z`
    if (innerRadius <= 0) return outer
    const i1 = polar(innerRadius, 0)
    const i2 = polar(innerRadius, 180)
    return `${outer}M${i1.x},${i1.y}A${innerRadius},${innerRadius} 0 1 0 ${i2.x},${i2.y}A${innerRadius},${innerRadius} 0 1 0 ${i1.x},${i1.y}Z`
  }
  const large = span > 180 ? 1 : 0
  const o0 = polar(outerRadius, startAngle)
  const o1 = polar(outerRadius, endAngle)
  if (innerRadius <= 0) {
    return `M0,0L${o0.x},${o0.y}A${outerRadius},${outerRadius} 0 ${large} 1 ${o1.x},${o1.y}Z`
  }
  const i1 = polar(innerRadius, endAngle)
  const i0 = polar(innerRadius, startAngle)
  return `M${o0.x},${o0.y}A${outerRadius},${outerRadius} 0 ${large} 1 ${o1.x},${o1.y}L${i1.x},${i1.y}A${innerRadius},${innerRadius} 0 ${large} 0 ${i0.x},${i0.y}Z`
}

export const defaultRingWidth = (ring: number) => [0, 76, 72, 68, 62, 96, 96, 96][ring] ?? 90

/** Keeps text upright: rotation in (-90°, 90°]. */
function upright(angle: number): number {
  let a = ((angle % 360) + 360) % 360
  if (a > 180) a -= 360
  if (a > 90) a -= 180
  if (a <= -90) a += 180
  return r(a)
}

export function layoutFan(index: TreeIndex, focusId: string, options: FanOptions): FanLayout {
  const G = Math.max(1, Math.floor(options.generations))
  const sweep = Math.min(360, Math.max(90, options.sweep))
  const r0 = options.centerRadius ?? 72
  const ringWidth = options.ringWidth ?? defaultRingWidth
  const start = -sweep / 2

  const { slots, repeats, firstSlot } = ahnentafel(index, focusId, G)
  const radii: number[] = [0, r0]
  for (let ring = 1; ring < G; ring++) radii.push(radii[ring]! + ringWidth(ring))
  const outerRadius = radii[G]!

  const sectors: FanSector[] = []
  for (let g = 2; g <= G; g++) {
    const ring = g - 1
    const inner = radii[ring]!
    const outer = radii[ring + 1]!
    const count = 2 ** (g - 1)
    const span = sweep / count
    for (let i = 0; i < count; i++) {
      const number = count + i
      const a0 = start + i * span
      const a1 = a0 + span
      const mid = (a0 + a1) / 2
      const rm = (inner + outer) / 2
      const arc = rad(span) * rm
      const width = outer - inner
      const mode: LabelMode = arc > width * 1.15 ? 'tangential' : 'radial'
      const p = polar(rm, mid)
      sectors.push({
        number,
        generation: g,
        personId: slots.get(number) ?? null,
        repeated: repeats.has(number),
        firstNumber: firstSlot.get(number) ?? null,
        startAngle: r(a0),
        endAngle: r(a1),
        innerRadius: inner,
        outerRadius: outer,
        path: sectorPath(inner, outer, a0, a1),
        label: {
          x: p.x,
          y: p.y,
          rotate: mode === 'tangential' ? upright(mid) : upright(mid - 90),
          mode,
          maxWidth: r(mode === 'tangential' ? arc * 0.86 : width * 0.88),
          maxHeight: r(mode === 'tangential' ? width * 0.8 : arc * 0.8)
        }
      })
    }
  }

  const centerPath = sweep >= 360 ? sectorPath(0, r0, 0, 360) : sectorPath(0, r0, start, start + sweep)
  return {
    center: {
      path: centerPath,
      radius: r0,
      personId: slots.get(1) ?? null,
      // Half fans keep the focus label above the straight edge.
      labelY: sweep <= 200 ? -r0 * 0.42 : 0
    },
    sectors,
    box: fanBox(outerRadius, sweep),
    outerRadius
  }
}

/** Bounding box of a fan of radius R and the given sweep, centred on 12 o'clock. */
export function fanBox(R: number, sweep: number): { x: number, y: number, width: number, height: number } {
  const start = -sweep / 2
  const points = [{ x: 0, y: 0 }]
  for (let a = start; a <= start + sweep + 1e-9; a += sweep / 72) points.push(polar(R, a))
  for (const cardinal of [-180, -90, 0, 90, 180]) {
    if (cardinal >= start && cardinal <= start + sweep) points.push(polar(R, cardinal))
  }
  const minX = Math.min(...points.map(p => p.x))
  const maxX = Math.max(...points.map(p => p.x))
  const minY = Math.min(...points.map(p => p.y))
  const maxY = Math.max(...points.map(p => p.y))
  return { x: r(minX), y: r(minY), width: r(maxX - minX), height: r(maxY - minY) }
}
