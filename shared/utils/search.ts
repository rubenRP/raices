import { foldText, type NameParts } from './names'

/** Results shown of each kind; the total says how many more there are. */
export const SEARCH_LIMIT = 12

/** The words to look for, without accents: "Núñez  José" → ['nunez', 'jose']. */
export function searchWords(query: string): string[] {
  return foldText(query).split(/\s+/).filter(Boolean)
}

/**
 * True when every word of the query is somewhere in the texts, in any order and with or without
 * accents: "bautismos lalin" finds "Libro 3 de bautismos" of "Lalín". An empty query matches all.
 */
export function matchesText(texts: Array<string | null | undefined>, query: string): boolean {
  const haystack = foldText(texts.filter(Boolean).join(' '))
  return searchWords(query).every(word => haystack.includes(word))
}

/** A person as the lists know them; `otherNames` are the ones other records give them. */
type SearchablePerson = NameParts & { otherNames?: string[] }

const ownNames = (p: SearchablePerson) => [p.givenNames, p.surname1, p.surname2, p.nickname].filter(Boolean).join(' ')

/** `matchesText()` on everything the person is called, plus any `extra` texts. */
export function matchesPerson(p: SearchablePerson, query: string, extra: string[] = []): boolean {
  return matchesText([ownNames(p), ...(p.otherNames ?? []), ...extra], query)
}

/**
 * The other name a person was found by, to explain a result whose own name does not match: "garzia"
 * finds Manuel García through "Manuel Garzía". Null when their own name is enough.
 */
export function matchedOtherName(p: SearchablePerson, query: string): string | null {
  const own = foldText(ownNames(p))
  const missing = searchWords(query).filter(word => !own.includes(word))
  return p.otherNames?.find(name => missing.some(word => foldText(name).includes(word))) ?? null
}

/** Puts first the items where the words of the query start a word: "ana" gives Ana before Juana. */
export function sortByWordStart<T>(items: T[], textOf: (item: T) => string, query: string): T[] {
  const words = searchWords(query)
  const starts = (item: T) => {
    const text = ` ${foldText(textOf(item)).replace(/[^\p{L}\p{N}]+/gu, ' ')}`
    return words.every(word => text.includes(` ${word}`))
  }
  const [first, rest]: [T[], T[]] = [[], []]
  for (const item of items) (starts(item) ? first : rest).push(item)
  return [...first, ...rest]
}

/** Where each word of the query is in `text`, as [start, end) positions in order. */
function findWords(text: string, query: string): Array<{ start: number, end: number, word: string }> {
  // Folding can change the length of a text, so each folded character remembers where it was.
  let folded = ''
  const at: number[] = []
  let position = 0
  for (const char of text) {
    const plain = char.trim() ? foldText(char) : char
    for (let i = 0; i < plain.length; i++) at.push(position)
    folded += plain
    position += char.length
  }
  at.push(text.length)

  const found: Array<{ start: number, end: number, word: string }> = []
  for (const word of new Set(searchWords(query))) {
    for (let i = folded.indexOf(word); i >= 0; i = folded.indexOf(word, i + word.length)) {
      found.push({ start: at[i]!, end: at[i + word.length]!, word })
    }
  }
  return found.sort((a, b) => a.start - b.start || b.end - a.end)
}

const HTML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, char => HTML_ESCAPES[char]!)

/** `text` as safe HTML with the words of the query inside <mark>. */
export function markMatches(text: string, query: string): string {
  let html = ''
  let done = 0
  for (const { start, end } of findWords(text, query)) {
    if (end <= done) continue
    const from = Math.max(start, done)
    html += `${escapeHtml(text.slice(done, from))}<mark>${escapeHtml(text.slice(from, end))}</mark>`
    done = end
  }
  return html + escapeHtml(text.slice(done))
}

/**
 * The part of a long text, on one line, where most words of the query are together. Null when none
 * of them is in it.
 */
export function searchExcerpt(text: string | null | undefined, query: string, length = 140): string | null {
  const line = (text ?? '').replace(/\s+/g, ' ').trim()
  const found = findWords(line, query)
  if (!found.length) return null
  if (line.length <= length) return line

  /** Shown before the first match, so it is read in context. */
  const lead = Math.round(length / 4)
  let best = found[0]!.start
  let most = 0
  for (const [i, { start }] of found.entries()) {
    const near = new Set<string>()
    for (let j = i; j < found.length && found[j]!.end <= start + length - lead; j++) near.add(found[j]!.word)
    if (near.size > most) [best, most] = [start, near.size]
  }

  let from = Math.max(0, Math.min(best - lead, line.length - length))
  let to = Math.min(line.length, from + length)
  // Whole words, unless one is longer than the room there is.
  if (from > 0) {
    const space = line.indexOf(' ', from)
    if (space >= 0 && space < best) from = space + 1
  }
  if (to < line.length) {
    const space = line.lastIndexOf(' ', to)
    if (space > best) to = space
  }
  return `${from > 0 ? '…' : ''}${line.slice(from, to)}${to < line.length ? '…' : ''}`
}
