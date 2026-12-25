/** Small view helpers shared by the tree charts. */
import type { KinGroup } from '../../constants/domain'
import { getDisplayLocale, type Locale } from '../locale'
import { displayName, surnames, type NameParts } from '../names'
import type { TreeIndex } from './graph'

/** Width of a compact card, with or without the circle of the photo or the initials. */
export function cardWidth(avatars: boolean): number {
  return avatars ? 176 : 152
}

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

/** Width in pixels of one line of text at a font size and weight, as the chart draws it. */
export type MeasureText = (text: string, fontSize: number, fontWeight: number) => number

/** The `fitText` estimate as a `MeasureText`, for when the real font cannot be measured. */
export const estimateTextWidth: MeasureText = (text, fontSize) => text.length * fontSize * 0.56

/** Like `fitText`, with widths from `measure` instead of an average glyph. */
export function fitMeasured(text: string, maxWidth: number, fontSize: number, fontWeight: number, measure: MeasureText): string {
  const clean = text.trim()
  if (measure(clean, fontSize, fontWeight) <= maxWidth) return clean
  const cut = (n: number) => `${clean.slice(0, n).trimEnd()}…`
  // Longest prefix that still fits with its ellipsis.
  let lo = 0
  let hi = clean.length - 1
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (measure(cut(mid), fontSize, fontWeight) <= maxWidth) lo = mid
    else hi = mid - 1
  }
  return lo > 0 ? cut(lo) : ''
}

/**
 * A person's name for a card, whole whenever possible: on one line, else given names over
 * surnames, at the largest size from `fontSize` down to `minSize` (in half pixels). Only a name
 * too long even then is shortened, line by line, at `minSize`.
 */
export function fitName(
  person: NameParts,
  maxWidth: number,
  measure: MeasureText,
  options: { fontSize: number, minSize: number, fontWeight: number }
): { lines: string[], fontSize: number } {
  const { fontSize, minSize, fontWeight } = options
  const given = person.givenNames.trim()
  const family = surnames(person)
  const layouts = [[displayName(person)]]
  if (given && family) layouts.push([given, family])
  for (let size = fontSize; size >= minSize; size -= 0.5) {
    const whole = layouts.find(lines => lines.every(line => measure(line, size, fontWeight) <= maxWidth))
    if (whole) return { lines: whole, fontSize: size }
  }
  const lines = layouts[layouts.length - 1]!.map(line => fitMeasured(line, maxWidth, minSize, fontWeight, measure))
  return { lines, fontSize: minSize }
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

/** 1st, 2nd, 3rd, 4th, 11th, 21st… */
function ordinal(n: number): string {
  const tens = n % 100
  const suffix = tens >= 11 && tens <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'
  return `${n}${suffix}`
}

/** "grandfather", "great-grandmother", "2nd great-grandparent"… for generation 3 and up. */
function englishAncestor(generation: number, sex: Sex): string {
  const base = word(sex, 'grandfather', 'grandmother', 'grandparent')
  if (generation === 3) return base
  if (generation === 4) return `great-${base}`
  return `${ordinal(generation - 3)} great-${base}`
}

/**
 * Kinship term for an Ahnentafel number. Spanish: 2 padre, 5 abuela paterna, 12 bisabuelo materno…
 * English: 2 father, 5 paternal grandmother, 12 maternal great-grandfather…
 */
export function ancestorLabel(n: number, sex: Sex, locale: Locale = getDisplayLocale()): string {
  if (n <= 1) return ''
  const generation = Math.floor(Math.log2(n)) + 1
  const paternal = n < 3 * 2 ** (generation - 2)
  if (locale === 'en') {
    if (n === 2) return 'father'
    if (n === 3) return 'mother'
    return `${paternal ? 'paternal' : 'maternal'} ${englishAncestor(generation, sex)}`
  }
  if (n === 2) return 'padre'
  if (n === 3) return 'madre'
  const side = paternal ? 'paterno' : 'materno'
  const sideWord = sex === 'female' ? side.replace(/o$/, 'a') : side
  const stem = ANCESTOR_STEMS[generation]
  if (stem === undefined) return `antepasad${sex === 'female' ? 'a' : 'o'} ${sideWord} (${generation - 1}.ª generación)`
  return `${stem}${word(sex, 'abuelo', 'abuela')} ${sideWord}`
}

const GENERATION_LABELS = ['', '', 'Padres', 'Abuelos', 'Bisabuelos', 'Tatarabuelos', 'Trastatarabuelos']

/**
 * Name of a generation of ancestors (1 = focus, 2 = parents): «Abuelos», «Bisabuelos»… /
 * "Grandparents", "Great-grandparents", "2nd great-grandparents"…
 */
export function generationLabel(generation: number, locale: Locale = getDisplayLocale()): string {
  if (locale === 'en') {
    if (generation <= 1) return ''
    if (generation === 2) return 'Parents'
    const label = englishAncestor(generation, 'unknown').replace(/parent$/, 'parents')
    return label.charAt(0).toUpperCase() + label.slice(1)
  }
  return GENERATION_LABELS[generation] || `${generation - 1}.ª generación`
}

/**
 * Kinship term for a descendant `depth` generations below. Spanish: hijo, nieta, bisnieto…
 * English: son, granddaughter, great-grandson, 2nd great-grandchild…
 */
export function descendantLabel(depth: number, sex: Sex, locale: Locale = getDisplayLocale()): string {
  if (depth <= 0) return ''
  if (locale === 'en') {
    if (depth === 1) return word(sex, 'son', 'daughter', 'child')
    const base = word(sex, 'grandson', 'granddaughter', 'grandchild')
    if (depth === 2) return base
    if (depth === 3) return `great-${base}`
    return `${ordinal(depth - 2)} great-${base}`
  }
  const terms: Array<[string, string]> = [['hijo', 'hija'], ['nieto', 'nieta'], ['bisnieto', 'bisnieta'], ['tataranieto', 'tataranieta']]
  const term = terms[depth - 1]
  if (!term) return `descendiente (${depth}.ª generación)`
  return word(sex, term[0], term[1])
}

/** Terms for a man, a woman and someone whose sex is not known. */
type KinTerms = Record<KinGroup, [string, string, string]>
const KIN_TERMS: Record<Locale, KinTerms> = {
  es: {
    parents: ['padre', 'madre', 'padre o madre'],
    children: ['hijo', 'hija', 'hijo/a'],
    siblings: ['hermano', 'hermana', 'hermano/a'],
    grandparents: ['abuelo', 'abuela', 'abuelo/a'],
    grandchildren: ['nieto', 'nieta', 'nieto/a'],
    unclesAunts: ['tío', 'tía', 'tío/a'],
    niecesNephews: ['sobrino', 'sobrina', 'sobrino/a'],
    greatGrandparents: ['bisabuelo', 'bisabuela', 'bisabuelo/a'],
    greatGrandchildren: ['bisnieto', 'bisnieta', 'bisnieto/a'],
    cousins: ['primo', 'prima', 'primo/a'],
    greatUnclesAunts: ['tío abuelo', 'tía abuela', 'tío/a abuelo/a'],
    greatNiecesNephews: ['sobrino nieto', 'sobrina nieta', 'sobrino/a nieto/a'],
    greatGreatGrandparents: ['tatarabuelo', 'tatarabuela', 'tatarabuelo/a'],
    greatGreatGrandchildren: ['tataranieto', 'tataranieta', 'tataranieto/a'],
    parentsCousins: ['tío segundo', 'tía segunda', 'tío/a segundo/a'],
    cousinsChildren: ['sobrino segundo', 'sobrina segunda', 'sobrino/a segundo/a'],
    secondCousins: ['primo segundo', 'prima segunda', 'primo/a segundo/a'],
    partners: ['pareja', 'pareja', 'pareja'],
    parentsInLaw: ['suegro', 'suegra', 'suegro/a'],
    siblingsInLaw: ['cuñado', 'cuñada', 'cuñado/a'],
    childrenInLaw: ['yerno', 'nuera', 'yerno o nuera']
  },
  en: {
    parents: ['father', 'mother', 'parent'],
    children: ['son', 'daughter', 'child'],
    siblings: ['brother', 'sister', 'sibling'],
    grandparents: ['grandfather', 'grandmother', 'grandparent'],
    grandchildren: ['grandson', 'granddaughter', 'grandchild'],
    unclesAunts: ['uncle', 'aunt', 'uncle or aunt'],
    niecesNephews: ['nephew', 'niece', 'niece or nephew'],
    greatGrandparents: ['great-grandfather', 'great-grandmother', 'great-grandparent'],
    greatGrandchildren: ['great-grandson', 'great-granddaughter', 'great-grandchild'],
    cousins: ['first cousin', 'first cousin', 'first cousin'],
    greatUnclesAunts: ['great-uncle', 'great-aunt', 'great-uncle or great-aunt'],
    greatNiecesNephews: ['great-nephew', 'great-niece', 'great-niece or great-nephew'],
    greatGreatGrandparents: ['2nd great-grandfather', '2nd great-grandmother', '2nd great-grandparent'],
    greatGreatGrandchildren: ['2nd great-grandson', '2nd great-granddaughter', '2nd great-grandchild'],
    parentsCousins: ['parent’s first cousin', 'parent’s first cousin', 'parent’s first cousin'],
    cousinsChildren: ['first cousin’s son', 'first cousin’s daughter', 'first cousin’s child'],
    secondCousins: ['second cousin', 'second cousin', 'second cousin'],
    partners: ['partner', 'partner', 'partner'],
    parentsInLaw: ['father-in-law', 'mother-in-law', 'parent-in-law'],
    siblingsInLaw: ['brother-in-law', 'sister-in-law', 'sibling-in-law'],
    childrenInLaw: ['son-in-law', 'daughter-in-law', 'child-in-law']
  }
}

/** What someone is to the focus person, in every way they are related: «tía abuela», «pareja, prima»… */
export function kinLabel(groups: readonly KinGroup[], sex: Sex, locale: Locale = getDisplayLocale()): string {
  return groups.map(group => word(sex, ...KIN_TERMS[locale][group])).join(', ')
}
