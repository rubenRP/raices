import { describe, expect, it } from 'vitest'
import {
  approximateAge,
  formatFuzzyDate,
  formatGedcomDate,
  fuzzyDateSortKey,
  fuzzyDateYear,
  isFuzzyDate,
  parseDatePart,
  parseFuzzyDate,
  parseGedcomDate
} from './dates'

describe('parseDatePart', () => {
  it.each([
    ['1890', { year: 1890 }],
    ['3/1890', { year: 1890, month: 3 }],
    ['12/03/1890', { year: 1890, month: 3, day: 12 }],
    ['12-3-1890', { year: 1890, month: 3, day: 12 }],
    ['1890-03-12', { year: 1890, month: 3, day: 12 }],
    ['12 de marzo de 1890', { year: 1890, month: 3, day: 12 }],
    ['marzo de 1890', { year: 1890, month: 3 }],
    ['Marzo 1890', { year: 1890, month: 3 }],
    ['12 mar. 1890', { year: 1890, month: 3, day: 12 }],
    ['1 de setiembre del 1801', { year: 1801, month: 9, day: 1 }]
  ])('parses %s', (input, expected) => {
    expect(parseDatePart(input)).toEqual(expected)
  })

  it.each(['', 'ayer', '31/02/1890', '29/02/1900', '13/1890', '0', 'marzoo 1890'])('rejects %s', (input) => {
    expect(parseDatePart(input)).toBeNull()
  })

  it('accepts 29 February in leap years', () => {
    expect(parseDatePart('29/02/1896')).toEqual({ year: 1896, month: 2, day: 29 })
  })
})

describe('parseFuzzyDate', () => {
  it.each([
    ['1750', { qualifier: 'exact', start: { year: 1750 } }],
    ['hacia 1750', { qualifier: 'about', start: { year: 1750 } }],
    ['h. 1750', { qualifier: 'about', start: { year: 1750 } }],
    ['c.1750', { qualifier: 'about', start: { year: 1750 } }],
    ['Alrededor de 1750', { qualifier: 'about', start: { year: 1750 } }],
    ['antes de 1730', { qualifier: 'before', start: { year: 1730 } }],
    ['ant. marzo de 1730', { qualifier: 'before', start: { year: 1730, month: 3 } }],
    ['Después de 1800', { qualifier: 'after', start: { year: 1800 } }],
    ['desp. 1800', { qualifier: 'after', start: { year: 1800 } }],
    ['est. 1700', { qualifier: 'estimated', start: { year: 1700 } }],
    ['calc. 1700', { qualifier: 'calculated', start: { year: 1700 } }],
    ['entre 1715 y 1720', { qualifier: 'between', start: { year: 1715 }, end: { year: 1720 } }],
    ['1715-1720', { qualifier: 'between', start: { year: 1715 }, end: { year: 1720 } }],
    ['de marzo de 1715 a 1720', { qualifier: 'between', start: { year: 1715, month: 3 }, end: { year: 1720 } }],
    ['el 3 de mayo de 1801', { qualifier: 'exact', start: { year: 1801, month: 5, day: 3 } }]
  ])('parses %s', (input, expected) => {
    expect(parseFuzzyDate(input)).toEqual(expected)
  })

  it.each(['', '   ', 'hacia', 'entre 1720 y 1715', 'pronto', null, undefined])('rejects %s', (input) => {
    expect(parseFuzzyDate(input)).toBeNull()
  })

  it('round-trips through the short format', () => {
    for (const text of ['h. 1750', 'ant. 1730', 'desp. 1800', 'est. 1700', 'entre 1715 y 1720', '12 mar 1890']) {
      expect(formatFuzzyDate(parseFuzzyDate(text))).toBe(text)
    }
  })
})

describe('formatFuzzyDate', () => {
  it('formats long style', () => {
    expect(formatFuzzyDate({ qualifier: 'exact', start: { year: 1890, month: 3, day: 12 } }, 'long')).toBe('12 de marzo de 1890')
    expect(formatFuzzyDate({ qualifier: 'about', start: { year: 1750 } }, 'long')).toBe('hacia 1750')
    expect(formatFuzzyDate({ qualifier: 'after', start: { year: 1800, month: 1 } }, 'long')).toBe('después de enero de 1800')
  })

  it('returns an empty string for no date', () => {
    expect(formatFuzzyDate(null)).toBe('')
  })
})

describe('sorting and years', () => {
  it('orders before < partial < exact < after within a year', () => {
    const keys = ['ant. 1750', '1750', 'mar 1750', '3 mar 1750', 'desp. 1750']
      .map(t => fuzzyDateSortKey(parseFuzzyDate(t)))
    expect(keys).toEqual([...keys].sort((a, b) => a! - b!))
  })

  it('uses the midpoint year for ranges', () => {
    expect(fuzzyDateYear(parseFuzzyDate('entre 1710 y 1720'))).toBe(1715)
  })
})

describe('isFuzzyDate', () => {
  it('validates shapes', () => {
    expect(isFuzzyDate({ qualifier: 'exact', start: { year: 1800 } })).toBe(true)
    expect(isFuzzyDate({ qualifier: 'between', start: { year: 1800 } })).toBe(false)
    expect(isFuzzyDate({ qualifier: 'exact', start: { year: 1800, day: 3 } })).toBe(false)
    expect(isFuzzyDate({ qualifier: 'soon', start: { year: 1800 } })).toBe(false)
    expect(isFuzzyDate('1800')).toBe(false)
  })
})

describe('approximateAge', () => {
  it('accounts for birthdays on exact dates', () => {
    const birth = parseFuzzyDate('12/03/1850')
    expect(approximateAge(birth, parseFuzzyDate('11/03/1900'))).toBe(49)
    expect(approximateAge(birth, parseFuzzyDate('12/03/1900'))).toBe(50)
  })

  it('subtracts years for fuzzy dates and ignores impossible spans', () => {
    expect(approximateAge(parseFuzzyDate('h. 1750'), parseFuzzyDate('1800'))).toBe(50)
    expect(approximateAge(parseFuzzyDate('1800'), parseFuzzyDate('1750'))).toBeNull()
    expect(approximateAge(null, parseFuzzyDate('1750'))).toBeNull()
  })
})

describe('GEDCOM dates', () => {
  it.each([
    ['12 MAR 1890', { qualifier: 'exact', start: { year: 1890, month: 3, day: 12 } }],
    ['MAR 1890', { qualifier: 'exact', start: { year: 1890, month: 3 } }],
    ['1890', { qualifier: 'exact', start: { year: 1890 } }],
    ['ABT 1750', { qualifier: 'about', start: { year: 1750 } }],
    ['EST 1700', { qualifier: 'estimated', start: { year: 1700 } }],
    ['CAL 1701', { qualifier: 'calculated', start: { year: 1701 } }],
    ['BEF 1730', { qualifier: 'before', start: { year: 1730 } }],
    ['AFT 2 FEB 1800', { qualifier: 'after', start: { year: 1800, month: 2, day: 2 } }],
    ['BET 1715 AND 1720', { qualifier: 'between', start: { year: 1715 }, end: { year: 1720 } }],
    ['FROM 1715 TO 1720', { qualifier: 'between', start: { year: 1715 }, end: { year: 1720 } }],
    ['FROM 1715', { qualifier: 'after', start: { year: 1715 } }],
    ['abt 1750', { qualifier: 'about', start: { year: 1750 } }],
    ['@#DJULIAN@ 1 JAN 1580', { qualifier: 'exact', start: { year: 1580, month: 1, day: 1 } }],
    ['INT 1890 (por Navidad)', { qualifier: 'exact', start: { year: 1890 } }],
    ['10 FEB 1750/51', { qualifier: 'exact', start: { year: 1751, month: 2, day: 10 } }],
    ['hacia 1750', { qualifier: 'about', start: { year: 1750 } }]
  ])('parses %s', (text, expected) => {
    expect(parseGedcomDate(text)).toEqual(expected)
  })

  it.each(['', '(en invierno)', '31 FEB 1890', 'BET 1720 AND 1715', '@#DHEBREW@ 5600'])('rejects %j', (text) => {
    expect(parseGedcomDate(text)).toBeNull()
  })

  it.each(['12 MAR 1890', 'MAR 1890', '1890', 'ABT 1750', 'EST 1700', 'CAL 1701', 'BEF 1730', 'AFT 1800', 'BET 1715 AND 1720'])('round-trips %s', (text) => {
    expect(formatGedcomDate(parseGedcomDate(text))).toBe(text)
  })
})

describe('English dates', () => {
  it.each([
    ['about 1750', { qualifier: 'about', start: { year: 1750 } }],
    ['abt. 1750', { qualifier: 'about', start: { year: 1750 } }],
    ['circa 1750', { qualifier: 'about', start: { year: 1750 } }],
    ['bef. 1730', { qualifier: 'before', start: { year: 1730 } }],
    ['after March 1800', { qualifier: 'after', start: { year: 1800, month: 3 } }],
    ['est. 1700', { qualifier: 'estimated', start: { year: 1700 } }],
    ['calculated 1700', { qualifier: 'calculated', start: { year: 1700 } }],
    ['between 1715 and 1720', { qualifier: 'between', start: { year: 1715 }, end: { year: 1720 } }],
    ['from 1715 to 1720', { qualifier: 'between', start: { year: 1715 }, end: { year: 1720 } }],
    ['12 March 1890', { qualifier: 'exact', start: { year: 1890, month: 3, day: 12 } }],
    ['March 12, 1890', { qualifier: 'exact', start: { year: 1890, month: 3, day: 12 } }],
    ['12th of March 1890', { qualifier: 'exact', start: { year: 1890, month: 3, day: 12 } }],
    ['on 1 Aug 1890', { qualifier: 'exact', start: { year: 1890, month: 8, day: 1 } }],
    ['Dec 1890', { qualifier: 'exact', start: { year: 1890, month: 12 } }]
  ])('parses %s whatever the interface language', (text, expected) => {
    expect(parseFuzzyDate(text)).toEqual(expected)
  })

  it('formats in the requested language', () => {
    const exact = { qualifier: 'exact', start: { year: 1890, month: 3, day: 12 } } as const
    expect(formatFuzzyDate(exact, 'short', 'en')).toBe('12 Mar 1890')
    expect(formatFuzzyDate(exact, 'long', 'en')).toBe('12 March 1890')
    expect(formatFuzzyDate(exact, 'long', 'es')).toBe('12 de marzo de 1890')
    expect(formatFuzzyDate({ qualifier: 'about', start: { year: 1750 } }, 'short', 'en')).toBe('abt. 1750')
    expect(formatFuzzyDate({ qualifier: 'before', start: { year: 1730, month: 5 } }, 'long', 'en')).toBe('before May 1730')
    expect(formatFuzzyDate({ qualifier: 'between', start: { year: 1715 }, end: { year: 1720 } }, 'short', 'en')).toBe('between 1715 and 1720')
  })

  it('reads back what it writes in either language', () => {
    for (const locale of ['es', 'en'] as const) {
      for (const date of [
        { qualifier: 'exact', start: { year: 1890, month: 9, day: 2 } },
        { qualifier: 'after', start: { year: 1800, month: 1 } },
        { qualifier: 'between', start: { year: 1715, month: 4 }, end: { year: 1720 } }
      ] as const) {
        expect(parseFuzzyDate(formatFuzzyDate(date, 'long', locale))).toEqual(date)
        expect(parseFuzzyDate(formatFuzzyDate(date, 'short', locale))).toEqual(date)
      }
    }
  })
})
