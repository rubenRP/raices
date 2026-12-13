/** Small view helpers shared by the tree charts. */
import type { TreeIndex } from './graph'

/** Person to centre a chart on: the requested one, else the home person, else the first person. */
export function resolveFocus(index: TreeIndex, requested: unknown, homePersonId: string | null | undefined): string | null {
  if (typeof requested === 'string' && index.persons.has(requested)) return requested
  if (homePersonId && index.persons.has(homePersonId)) return homePersonId
  return index.persons.keys().next().value ?? null
}

/**
 * Shortens text to fit `maxWidth` pixels at `fontSize`, with an ellipsis. SVG text cannot wrap or
 * clip itself, so this estimates with an average glyph width (Instrument Sans ≈ 0.56 em).
 */
export function fitText(text: string, maxWidth: number, fontSize: number, charWidth = 0.56): string {
  const clean = text.trim()
  const maxChars = Math.floor(maxWidth / (fontSize * charWidth))
  if (clean.length <= maxChars) return clean
  if (maxChars < 2) return ''
  return `${clean.slice(0, maxChars - 1).trimEnd()}…`
}

/** Relative luminance of a #rrggbb colour (WCAG). */
export function luminance(hex: string): number {
  const channels = [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
  const [r, g, b] = channels.map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

/** The ink (of two text colours) that reads best on `fill`. */
export function bestInk(fill: string, dark: string, light: string): string {
  return contrastRatio(fill, dark) >= contrastRatio(fill, light) ? dark : light
}

type Sex = 'male' | 'female' | 'unknown'
const word = (sex: Sex, male: string, female: string, unknown = `${male}/a`) => (sex === 'male' ? male : sex === 'female' ? female : unknown)
// Indexed by generation (1 = focus, 3 = grandparents).
const ANCESTOR_STEMS = ['', '', '', '', 'bis', 'tatar', 'trastatar']

/** Spanish kinship term for an Ahnentafel number: 2 padre, 5 abuela paterna, 12 bisabuelo materno… */
export function ancestorLabel(n: number, sex: Sex): string {
  if (n <= 1) return ''
  if (n === 2) return 'padre'
  if (n === 3) return 'madre'
  const generation = Math.floor(Math.log2(n)) + 1
  const side = n < 3 * 2 ** (generation - 2) ? 'paterno' : 'materno'
  const sideWord = sex === 'female' ? side.replace(/o$/, 'a') : side
  const stem = ANCESTOR_STEMS[generation]
  if (stem === undefined) return `antepasad${sex === 'female' ? 'a' : 'o'} ${sideWord} (${generation - 1}.ª generación)`
  return `${stem}${word(sex, 'abuelo', 'abuela')} ${sideWord}`
}

const GENERATION_LABELS = ['', '', 'Padres', 'Abuelos', 'Bisabuelos', 'Tatarabuelos', 'Trastatarabuelos']

/** Spanish name of a generation of ancestors (1 = focus, 2 = parents): «Abuelos», «Bisabuelos»… */
export function generationLabel(generation: number): string {
  return GENERATION_LABELS[generation] || `${generation - 1}.ª generación`
}

/** Spanish kinship term for a descendant `depth` generations below: hijo, nieta, bisnieto… */
export function descendantLabel(depth: number, sex: Sex): string {
  if (depth <= 0) return ''
  const terms: Array<[string, string]> = [['hijo', 'hija'], ['nieto', 'nieta'], ['bisnieto', 'bisnieta'], ['tataranieto', 'tataranieta']]
  const term = terms[depth - 1]
  if (!term) return `descendiente (${depth}.ª generación)`
  return word(sex, term[0], term[1])
}
