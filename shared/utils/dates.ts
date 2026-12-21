import { getDisplayLocale, type Locale } from './locale'

/**
 * Fuzzy (genealogical) dates.
 *
 * Old records rarely give exact dates: "hacia 1750", "antes de 1730", "entre 1715 y 1720".
 * A FuzzyDate keeps the precision the record actually gives (year, month or day) plus a qualifier.
 * Text in Spanish or English is understood whatever the interface language; formatting follows the
 * interface language (or an explicit locale, on the server).
 */

export const DATE_QUALIFIERS = ['exact', 'about', 'estimated', 'calculated', 'before', 'after', 'between'] as const
export type DateQualifier = (typeof DATE_QUALIFIERS)[number]

export interface DatePart {
  year: number
  month?: number
  day?: number
}

export interface FuzzyDate {
  qualifier: DateQualifier
  start: DatePart
  /** Only for `between`. */
  end?: DatePart
}

type Qualifier = Exclude<DateQualifier, 'exact' | 'between'>

/** How dates read in each interface language. */
const DATE_TEXT: Record<Locale, {
  monthsLong: readonly string[]
  monthsShort: readonly string[]
  shortPrefix: Record<Qualifier, string>
  longPrefix: Record<Qualifier, string>
  between: (start: string, end: string) => string
  longPart: (month: string, year: number, day?: number) => string
}> = {
  es: {
    monthsLong: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
    monthsShort: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
    shortPrefix: { about: 'h.', estimated: 'est.', calculated: 'calc.', before: 'ant.', after: 'desp.' },
    longPrefix: { about: 'hacia', estimated: 'estimado', calculated: 'calculado', before: 'antes de', after: 'después de' },
    between: (start, end) => `entre ${start} y ${end}`,
    longPart: (month, year, day) => (day === undefined ? `${month} de ${year}` : `${day} de ${month} de ${year}`)
  },
  en: {
    monthsLong: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    shortPrefix: { about: 'abt.', estimated: 'est.', calculated: 'calc.', before: 'bef.', after: 'aft.' },
    longPrefix: { about: 'about', estimated: 'estimated', calculated: 'calculated', before: 'before', after: 'after' },
    between: (start, end) => `between ${start} and ${end}`,
    longPart: (month, year, day) => (day === undefined ? `${month} ${year}` : `${day} ${month} ${year}`)
  }
}

/** Month names of every language, lowercase without accents, for parsing. */
const MONTH_WORDS = Object.values(DATE_TEXT).map(({ monthsLong, monthsShort }) => ({
  long: monthsLong.map(m => m.toLowerCase()),
  short: monthsShort.map(m => m.toLowerCase())
}))

const MONTH_ALIASES: Record<string, number> = {
  setiembre: 9,
  sept: 9,
  set: 9
}

const QUALIFIER_PREFIXES: Array<{ qualifier: Qualifier, words: string[] }> = [
  {
    qualifier: 'about',
    words: ['alrededor de', 'aproximadamente', 'approximately', 'aprox', 'approx', 'hacia', 'sobre', 'around', 'about', 'circa', 'abt', 'ca', 'c', 'h', '~']
  },
  { qualifier: 'estimated', words: ['estimadamente', 'estimado', 'estimada', 'estimated', 'est'] },
  { qualifier: 'calculated', words: ['calculado', 'calculada', 'calculated', 'calc', 'cal'] },
  { qualifier: 'before', words: ['antes de', 'antes del', 'antes', 'ant', 'a de', 'before', 'bef', '<'] },
  { qualifier: 'after', words: ['despues de', 'despues del', 'despues', 'desp', 'tras', 'd de', 'after', 'aft', '>'] }
]

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

export function daysInMonth(year: number, month: number): number {
  return [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 31
}

export function isValidDatePart(part: DatePart): boolean {
  if (!Number.isInteger(part.year) || part.year < 1 || part.year > 2999) return false
  if (part.month === undefined) return part.day === undefined
  if (!Number.isInteger(part.month) || part.month < 1 || part.month > 12) return false
  if (part.day === undefined) return true
  return Number.isInteger(part.day) && part.day >= 1 && part.day <= daysInMonth(part.year, part.month)
}

/** Lowercase, strip accents and collapse whitespace so "Después  de" matches "despues de". */
function normalize(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function monthFromWord(word: string): number | undefined {
  const clean = word.replace(/\.$/, '')
  if (MONTH_ALIASES[clean]) return MONTH_ALIASES[clean]
  for (const { long, short } of MONTH_WORDS) {
    const exact = long.indexOf(clean)
    if (exact >= 0) return exact + 1
    if (clean.length >= 3) {
      const abbreviated = short.findIndex((m, i) => clean.startsWith(m) && long[i]!.startsWith(clean))
      if (abbreviated >= 0) return abbreviated + 1
    }
  }
  return undefined
}

/** "12" or "12th" → "12". */
function dayWord(word: string): string | undefined {
  return word.match(/^(\d{1,2})(?:st|nd|rd|th|º|o)?$/)?.[1]
}

/**
 * Parses a single point in time: "1890", "3/1890", "12/03/1890" (day first), "1890-03-12",
 * "12 de marzo de 1890", "mar 1890", "12 March 1890", "March 12, 1890".
 */
export function parseDatePart(input: string): DatePart | null {
  const text = normalize(input).replace(/,/g, ' ').replace(/\s+/g, ' ').trim()
  if (!text) return null

  let match = text.match(/^(\d{1,4})$/)
  if (match) return checked({ year: Number(match[1]) })

  match = text.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/)
  if (match) {
    return checked({ year: Number(match[1]), month: Number(match[2]), ...(match[3] ? { day: Number(match[3]) } : {}) })
  }

  match = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{3,4})$/)
  if (match) return checked({ year: Number(match[3]), month: Number(match[2]), day: Number(match[1]) })

  match = text.match(/^(\d{1,2})[/.-](\d{3,4})$/)
  if (match) return checked({ year: Number(match[2]), month: Number(match[1]) })

  // Words: "[12 [de]] marzo [de|del] 1890", "[12[th] [of]] March 1890", "March 12 1890" (comma removed)
  const words = text.split(' ').filter(w => w !== 'de' && w !== 'del' && w !== 'of')
  const yearWord = words[words.length - 1]
  if (!yearWord || !/^\d{1,4}$/.test(yearWord)) return null
  if (words.length === 2) {
    const month = monthFromWord(words[0]!)
    return month ? checked({ year: Number(yearWord), month }) : null
  }
  if (words.length === 3) {
    const dayFirst = dayWord(words[0]!)
    const dayFirstMonth = monthFromWord(words[1]!)
    if (dayFirst && dayFirstMonth) return checked({ year: Number(yearWord), month: dayFirstMonth, day: Number(dayFirst) })
    const monthFirst = monthFromWord(words[0]!)
    const daySecond = dayWord(words[1]!)
    if (monthFirst && daySecond) return checked({ year: Number(yearWord), month: monthFirst, day: Number(daySecond) })
  }
  return null
}

function checked(part: DatePart): DatePart | null {
  return isValidDatePart(part) ? part : null
}

function compareParts(a: DatePart, b: DatePart): number {
  return datePartSortKey(a) - datePartSortKey(b)
}

/**
 * Parses genealogical date text in Spanish or English. Returns null when the text is empty or not
 * understood.
 *
 * Examples: "1890", "12/03/1890", "12 de marzo de 1890", "hacia 1750", "h. 1750", "antes de 1730",
 * "después de 1800", "est. 1700", "entre 1715 y 1720", "1715-1720", "about 1750", "bef. 1730",
 * "between 1715 and 1720", "March 12, 1890".
 */
export function parseFuzzyDate(input: string | null | undefined): FuzzyDate | null {
  if (!input) return null
  let text = normalize(input)
  if (!text) return null

  const between = text.match(/^(?:entre|de|desde|between|bet\.?|from)\s+(.+?)\s+(?:y|a|hasta|and|to|-)\s+(.+)$/)
    ?? text.match(/^(\d{3,4})\s*-\s*(\d{3,4})$/)
  if (between) {
    const start = parseDatePart(between[1]!)
    const end = parseDatePart(between[2]!)
    if (!start || !end || compareParts(start, end) > 0) return null
    return { qualifier: 'between', start, end }
  }

  for (const { qualifier, words } of QUALIFIER_PREFIXES) {
    for (const word of words) {
      // A prefix may be followed by a dot ("h.", "ant.") and must be a whole word.
      const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const re = new RegExp(`^${escaped}(?:\\.|\\b|(?=\\d))\\s*`)
      if (re.test(text)) {
        const rest = text.replace(re, '')
        const start = parseDatePart(rest)
        if (start) return { qualifier, start }
      }
    }
  }

  text = text.replace(/^(?:el|on|the)\s+/, '')
  const start = parseDatePart(text)
  return start ? { qualifier: 'exact', start } : null
}

/** "12 mar 1890" / "12 de marzo de 1890" in Spanish, "12 Mar 1890" / "12 March 1890" in English. */
export function formatDatePart(part: DatePart, style: 'short' | 'long' = 'short', locale: Locale = getDisplayLocale()): string {
  const text = DATE_TEXT[locale]
  if (part.month === undefined) return String(part.year)
  if (style === 'long') return text.longPart(text.monthsLong[part.month - 1]!, part.year, part.day)
  const month = text.monthsShort[part.month - 1]
  return part.day === undefined ? `${month} ${part.year}` : `${part.day} ${month} ${part.year}`
}

export function formatFuzzyDate(date: FuzzyDate | null | undefined, style: 'short' | 'long' = 'short', locale: Locale = getDisplayLocale()): string {
  if (!date) return ''
  const text = DATE_TEXT[locale]
  const start = formatDatePart(date.start, style, locale)
  if (date.qualifier === 'exact') return start
  if (date.qualifier === 'between') return text.between(start, date.end ? formatDatePart(date.end, style, locale) : '?')
  const prefix = style === 'long' ? text.longPrefix[date.qualifier] : text.shortPrefix[date.qualifier]
  return `${prefix} ${start}`
}

/** Short qualifier written before a bare year ("h. 1750", "abt. 1750"), as in life spans. */
export function qualifierAbbreviation(qualifier: Qualifier, locale: Locale = getDisplayLocale()): string {
  return DATE_TEXT[locale].shortPrefix[qualifier]
}

/** YYYYMMDD with unknown month/day as 00, so partial dates sort before exact dates in the same year. */
export function datePartSortKey(part: DatePart): number {
  return part.year * 10000 + (part.month ?? 0) * 100 + (part.day ?? 0)
}

/** Sort key for a fuzzy date (null when there is no date). `before` sorts just before its year, `after` just after. */
export function fuzzyDateSortKey(date: FuzzyDate | null | undefined): number | null {
  if (!date) return null
  const key = datePartSortKey(date.start)
  if (date.qualifier === 'before') return key - 1
  if (date.qualifier === 'after') {
    // Just after the whole period the record names: "desp. 1750" sorts after "31 dic 1750".
    const { year, month, day } = date.start
    if (month === undefined) return year * 10000 + 1232
    if (day === undefined) return year * 10000 + month * 100 + 32
    return key + 1
  }
  return key
}

/** Representative year, e.g. for ages and the timeline. `between` uses the midpoint. */
export function fuzzyDateYear(date: FuzzyDate | null | undefined): number | null {
  if (!date) return null
  if (date.qualifier === 'between' && date.end) return Math.round((date.start.year + date.end.year) / 2)
  return date.start.year
}

export function isFuzzyDate(value: unknown): value is FuzzyDate {
  if (!value || typeof value !== 'object') return false
  const v = value as Partial<FuzzyDate>
  if (!v.qualifier || !DATE_QUALIFIERS.includes(v.qualifier)) return false
  if (!v.start || !isValidDatePart(v.start)) return false
  if (v.qualifier === 'between') return !!v.end && isValidDatePart(v.end) && compareParts(v.start, v.end) <= 0
  return v.end === undefined
}

/** Approximate age in whole years between two dates, or null when either is unknown. */
export function approximateAge(from: FuzzyDate | null | undefined, to: FuzzyDate | null | undefined): number | null {
  const a = fuzzyDateYear(from)
  const b = fuzzyDateYear(to)
  if (a === null || b === null || b < a) return null
  if (from?.qualifier === 'exact' && to?.qualifier === 'exact' && from.start.month && to.start.month) {
    const beforeBirthday = to.start.month < from.start.month
      || (to.start.month === from.start.month && (to.start.day ?? 0) < (from.start.day ?? 0))
    return b - a - (beforeBirthday ? 1 : 0)
  }
  return b - a
}

/** GEDCOM month abbreviations (English, as the standard requires). */
const GEDCOM_MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const

const GEDCOM_PREFIX: Record<Qualifier, string> = {
  about: 'ABT',
  estimated: 'EST',
  calculated: 'CAL',
  before: 'BEF',
  after: 'AFT'
}

function formatGedcomPart(part: DatePart): string {
  const year = String(part.year)
  if (part.month === undefined) return year
  const month = GEDCOM_MONTHS[part.month - 1]
  return part.day === undefined ? `${month} ${year}` : `${part.day} ${month} ${year}`
}

/** GEDCOM 5.5.1 date value: "12 MAR 1890", "ABT 1750", "BET 1715 AND 1720". */
export function formatGedcomDate(date: FuzzyDate | null | undefined): string {
  if (!date) return ''
  const start = formatGedcomPart(date.start)
  if (date.qualifier === 'exact') return start
  if (date.qualifier === 'between') return `BET ${start} AND ${date.end ? formatGedcomPart(date.end) : start}`
  return `${GEDCOM_PREFIX[date.qualifier]} ${start}`
}

/**
 * One GEDCOM date: "[day] [MON] year". A dual year such as "1750/51" (the old new-year rule) is
 * read as the later, modern year.
 */
function parseGedcomPart(text: string): DatePart | null {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0 || words.length > 3) return null
  const yearMatch = words[words.length - 1]!.match(/^(\d{1,4})(?:\/(\d{1,2}))?$/)
  if (!yearMatch) return null
  let year = Number(yearMatch[1])
  if (yearMatch[2]) {
    const tail = yearMatch[2]
    const base = Math.floor(year / 10 ** tail.length) * 10 ** tail.length
    year = base + Number(tail) < year ? base + 10 ** tail.length + Number(tail) : base + Number(tail)
  }
  if (words.length === 1) return checked({ year })
  const month = GEDCOM_MONTHS.indexOf(words[words.length - 2] as typeof GEDCOM_MONTHS[number]) + 1
  if (month === 0) return null
  if (words.length === 2) return checked({ year, month })
  if (!/^\d{1,2}$/.test(words[0]!)) return null
  return checked({ year, month, day: Number(words[0]) })
}

/**
 * Parses a GEDCOM date value (ABT, EST, CAL, BEF, AFT, BET…AND, FROM…TO, INT). Falls back to the
 * free-text parser for files that write dates as text. Returns null when the value is empty or
 * not understood (a date phrase in parentheses, a non-Gregorian calendar we cannot convert…).
 */
export function parseGedcomDate(input: string | null | undefined): FuzzyDate | null {
  if (!input) return null
  // Gregorian and Julian dates read the same for genealogy; drop the calendar escape.
  let text = input.toUpperCase().replace(/@#D(?:GREGORIAN|JULIAN)@/g, ' ').replace(/\s+/g, ' ').trim()
  if (!text || /@#D/.test(text)) return null
  // "INT 1890 (about Christmas)": keep the interpreted date, drop the phrase.
  text = text.replace(/^INT\s+/, '').replace(/\s*\(.*\)\s*$/, '').trim()
  if (!text) return null

  let match = text.match(/^BET\s+(.+?)\s+AND\s+(.+)$/) ?? text.match(/^FROM\s+(.+?)\s+TO\s+(.+)$/)
  if (match) {
    const start = parseGedcomPart(match[1]!)
    const end = parseGedcomPart(match[2]!)
    if (!start || !end || compareParts(start, end) > 0) return null
    return { qualifier: 'between', start, end }
  }
  match = text.match(/^(ABT|EST|CAL|BEF|AFT|FROM|TO)\s+(.+)$/)
  if (match) {
    const start = parseGedcomPart(match[2]!)
    if (!start) return null
    const qualifier = ({ ABT: 'about', EST: 'estimated', CAL: 'calculated', BEF: 'before', AFT: 'after', FROM: 'after', TO: 'before' } as const)[match[1] as 'ABT']
    return { qualifier, start }
  }
  const start = parseGedcomPart(text)
  if (start) return { qualifier: 'exact', start }
  return parseFuzzyDate(input)
}
