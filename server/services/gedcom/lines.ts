/**
 * GEDCOM lines: decoding the file's bytes, parsing lines into a tree of nodes, and writing nodes
 * back as lines. Pure functions, no database.
 */

export interface GedcomNode {
  level: number
  xref?: string
  tag: string
  /** Value with CONT/CONC already joined and "@@" unescaped. Pointers keep their "@X@" form. */
  value: string
  children: GedcomNode[]
}

// ANSEL (ANSI/NISO Z39.47) as GEDCOM uses it: spacing characters and combining diacritics.
const ANSEL_SPACING: Record<number, string> = {
  0xA1: 'Ł', 0xA2: 'Ø', 0xA3: 'Đ', 0xA4: 'Þ', 0xA5: 'Æ', 0xA6: 'Œ', 0xA7: 'ʹ', 0xA8: '·',
  0xA9: '♭', 0xAA: '®', 0xAB: '±', 0xAC: 'Ơ', 0xAD: 'Ư', 0xAE: 'ʼ', 0xB0: 'ʻ', 0xB1: 'ł',
  0xB2: 'ø', 0xB3: 'đ', 0xB4: 'þ', 0xB5: 'æ', 0xB6: 'œ', 0xB7: 'ʺ', 0xB8: 'ı', 0xB9: '£',
  0xBA: 'ð', 0xBC: 'ơ', 0xBD: 'ư', 0xC0: '°', 0xC1: 'ℓ', 0xC2: '℗', 0xC3: '©', 0xC4: '♯',
  0xC5: '¿', 0xC6: '¡', 0xC7: 'ß', 0xC8: '€', 0xCF: 'ß'
}
const ANSEL_COMBINING: Record<number, string> = {
  0xE0: '\u0309', 0xE1: '\u0300', 0xE2: '\u0301', 0xE3: '\u0302', 0xE4: '\u0303', 0xE5: '\u0304',
  0xE6: '\u0306', 0xE7: '\u0307', 0xE8: '\u0308', 0xE9: '\u030C', 0xEA: '\u030A', 0xEB: '\uFE20',
  0xEC: '\uFE21', 0xED: '\u0315', 0xEE: '\u030B', 0xEF: '\u0310', 0xF0: '\u0327', 0xF1: '\u0328',
  0xF2: '\u0323', 0xF3: '\u0324', 0xF4: '\u0325', 0xF5: '\u0333', 0xF6: '\u0332', 0xF7: '\u0326',
  0xF8: '\u031C', 0xF9: '\u032E', 0xFA: '\uFE22', 0xFB: '\uFE23', 0xFE: '\u0313'
}

/** ANSEL puts combining marks before their base letter; Unicode puts them after. */
export function decodeAnsel(bytes: Uint8Array): string {
  let out = ''
  let pending = ''
  for (const byte of bytes) {
    const combining = ANSEL_COMBINING[byte]
    if (combining) {
      pending += combining
      continue
    }
    const char = byte < 0x80 ? String.fromCharCode(byte) : (ANSEL_SPACING[byte] ?? '\uFFFD')
    out += char + pending
    pending = ''
  }
  return (out + pending).normalize('NFC')
}

/**
 * Text of a GEDCOM file. Honours a byte-order mark, decodes ANSEL when the header declares it, and
 * otherwise prefers UTF-8, falling back to Windows-1252 (what most "ANSI" files really are).
 */
export function decodeGedcom(bytes: Uint8Array): string {
  if (bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) return new TextDecoder('utf-8').decode(bytes.subarray(3))
  if (bytes[0] === 0xFF && bytes[1] === 0xFE) return new TextDecoder('utf-16le').decode(bytes.subarray(2))
  if (bytes[0] === 0xFE && bytes[1] === 0xFF) return new TextDecoder('utf-16be').decode(bytes.subarray(2))
  // UTF-16 without a BOM: "0 HEAD" with a zero byte after every ASCII byte.
  if (bytes[0] === 0x30 && bytes[1] === 0x00) return new TextDecoder('utf-16le').decode(bytes)
  if (bytes[0] === 0x00 && bytes[1] === 0x30) return new TextDecoder('utf-16be').decode(bytes)

  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 4096))
  const charset = head.match(/^\s*1\s+CHAR\s+(\S+)/m)?.[1]?.toUpperCase()
  if (charset === 'ANSEL') return decodeAnsel(bytes)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

const LINE = /^\s*(\d{1,2})\s+(?:(@[^@\s]+@)\s+)?([A-Za-z0-9_]+)(?: (.*))?$/

function unescapeValue(value: string): string {
  return /^@[^@\s]+@$/.test(value) ? value : value.replace(/@@/g, '@')
}

/**
 * Parses GEDCOM text into level-0 records. CONT and CONC lines are folded into their parent's
 * value. Malformed lines are skipped and reported by line number.
 */
export function parseGedcomLines(text: string): { records: GedcomNode[], badLines: number[] } {
  const records: GedcomNode[] = []
  const badLines: number[] = []
  const stack: GedcomNode[] = []
  const lines = text.split(/\r\n|\r|\n/)
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]!
    if (!raw.trim()) continue
    const match = raw.match(LINE)
    if (!match) {
      badLines.push(i + 1)
      continue
    }
    const level = Number(match[1])
    const tag = match[3]!.toUpperCase()
    const value = match[4] ?? ''

    if (tag === 'CONT' || tag === 'CONC') {
      const parent = stack[level - 1]
      if (!parent || level === 0) {
        badLines.push(i + 1)
        continue
      }
      parent.value += (tag === 'CONT' ? '\n' : '') + unescapeValue(value)
      continue
    }

    const node: GedcomNode = { level, tag, value: unescapeValue(value), children: [], ...(match[2] ? { xref: match[2] } : {}) }
    if (level === 0) {
      records.push(node)
      stack.length = 0
      stack[0] = node
      continue
    }
    // Lenient about level jumps: attach to the nearest open ancestor.
    let parentLevel = Math.min(level - 1, stack.length - 1)
    while (parentLevel >= 0 && !stack[parentLevel]) parentLevel--
    const parent = stack[parentLevel]
    if (!parent) {
      badLines.push(i + 1)
      continue
    }
    parent.children.push(node)
    stack.length = parentLevel + 1
    stack[parentLevel + 1] = node
    node.level = parentLevel + 1
  }
  return { records, badLines }
}

/** First child with the tag. */
export function child(node: GedcomNode, tag: string): GedcomNode | undefined {
  return node.children.find(c => c.tag === tag)
}

/** Every child with the tag. */
export function children(node: GedcomNode, tag: string): GedcomNode[] {
  return node.children.filter(c => c.tag === tag)
}

/** Trimmed value of the first child with the tag, or '' . */
export function childValue(node: GedcomNode, tag: string): string {
  return child(node, tag)?.value.trim() ?? ''
}

export function isPointer(value: string): boolean {
  return /^@[^@\s]+@$/.test(value.trim())
}

/** Longest piece of a value on one line; the standard allows 255 characters per line. */
const MAX_CHUNK = 200

/** Splits a long line so that no CONC piece starts or ends with a space (some readers trim them). */
function chunks(line: string): string[] {
  const out: string[] = []
  let rest = line
  while ([...rest].length > MAX_CHUNK) {
    const chars = [...rest]
    let cut = MAX_CHUNK
    while (cut > MAX_CHUNK / 2 && (chars[cut - 1] === ' ' || chars[cut] === ' ')) cut--
    out.push(chars.slice(0, cut).join(''))
    rest = chars.slice(cut).join('')
  }
  out.push(rest)
  return out
}

/** Builds GEDCOM text line by line. Text values are escaped and split with CONT/CONC. */
export class GedcomWriter {
  private lines: string[] = []

  /** A line whose value is a pointer ("@I1@") or another value that must not be escaped. */
  raw(level: number, tag: string, value = '', xref?: string) {
    this.lines.push([String(level), xref, tag, value].filter(Boolean).join(' '))
  }

  /** A line with a text value; skipped when the value is empty unless `always` is set. */
  text(level: number, tag: string, value: string | null | undefined, always = false) {
    const text = (value ?? '').replace(/\r\n?/g, '\n').replace(/@/g, '@@')
    if (!text.trim() && !always) return
    const [first = '', ...more] = text.split('\n')
    const firstChunks = chunks(first)
    this.raw(level, tag, firstChunks[0])
    for (const piece of firstChunks.slice(1)) this.raw(level + 1, 'CONC', piece)
    for (const line of more) {
      const lineChunks = chunks(line)
      this.raw(level + 1, 'CONT', lineChunks[0])
      for (const piece of lineChunks.slice(1)) this.raw(level + 1, 'CONC', piece)
    }
  }

  toString(): string {
    return this.lines.join('\r\n') + '\r\n'
  }
}
