import type { MediaKind } from '../constants/domain'
import type { MediaLink } from '../types/api'
import type { DatePart, FuzzyDate } from './dates'
import { joinList } from './format'
import { getDisplayLocale, type Locale } from './locale'

/**
 * Stored files are named by content: media/<sha256>.<ext>. The name never changes when the
 * metadata is edited, and the same file uploaded twice lands on the same key. The name people see
 * (downloads, detail panel) is built from the metadata instead, see mediaFileName().
 */
export const MEDIA_PATHNAME = /^media\/[0-9a-f]{64}\.[a-z0-9]{1,10}$/

/** Largest file accepted, in MB. */
export const MAX_UPLOAD_MB = 100

const TYPE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/heic': 'heic',
  'image/tiff': 'tif',
  'image/bmp': 'bmp',
  'application/pdf': 'pdf'
}

/** Lower-case extension from the file name, else from the media type, else "bin". */
export function fileExtension(fileName: string, contentType = ''): string {
  const match = /\.([a-z0-9]{1,10})$/i.exec(fileName.trim())
  if (match) {
    const ext = match[1]!.toLowerCase()
    return ext === 'jpeg' ? 'jpg' : ext
  }
  return TYPE_EXTENSIONS[contentType.toLowerCase()] ?? 'bin'
}

export function mediaPathname(sha256: string, extension: string): string {
  return `media/${sha256}.${extension}`
}

/** Hex SHA-256 of the bytes (Web Crypto, available in browsers and Node). */
export async function sha256Hex(data: ArrayBuffer | Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data as BufferSource)
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
}

function isoPart(part: DatePart): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return [String(part.year).padStart(4, '0'), part.month && pad(part.month), part.month && part.day && pad(part.day)]
    .filter(Boolean)
    .join('-')
}

const TITLE_WORDS: Record<Locale, { nouns: Record<MediaKind, string>, of: string, file: string }> = {
  es: { nouns: { photo: 'Foto', certificate: 'Partida', document: 'Documento', other: 'Archivo' }, of: 'de', file: 'archivo' },
  en: { nouns: { photo: 'Photo', certificate: 'Record', document: 'Document', other: 'File' }, of: 'of', file: 'file' }
}

type LinkLabel = Pick<MediaLink, 'label' | 'personId' | 'familyId'>

/**
 * Title to show: the one typed in the form, else one built from the kind and what the file is
 * linked to, e.g. "Foto de Ramona Álvarez" or "Partida: Bautismo de Juan Pérez" ("Photo of…",
 * "Record: Baptism of…"). Uploads no longer take the file name as title (it was
 * "Screenshot 2026-…" or "IMG_1234" most of the time).
 */
export function mediaTitle(item: { title: string, kind: MediaKind, links?: LinkLabel[] }, locale: Locale = getDisplayLocale()): string {
  const title = item.title.trim()
  if (title) return title
  const words = TITLE_WORDS[locale]
  const links = (item.links ?? []).filter(l => l.label)
  const people = links.filter(l => l.personId || l.familyId).map(l => l.label)
  const others = links.filter(l => !l.personId && !l.familyId).map(l => l.label)
  let text = words.nouns[item.kind]
  if (people.length) text += ` ${words.of} ${joinList(people, locale, 3)}`
  if (others.length) text += `: ${joinList(others, locale, 3)}`
  return text
}

/**
 * Human file name: "<date> <title>.<ext>" (title as in mediaTitle), with the date as
 * YYYY[-MM[-DD]] so names sort chronologically.
 */
export function mediaFileName(item: { title: string, kind: MediaKind, links?: LinkLabel[], date: FuzzyDate | null, pathname: string }, locale: Locale = getDisplayLocale()): string {
  const date = item.date ? isoPart(item.date.start) : ''
  const title = mediaTitle(item, locale)
    .replace(/[/\\:*?"<>|\p{Cc}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
  const base = [date, title].filter(Boolean).join(' ') || TITLE_WORDS[locale].file
  return `${base}.${fileExtension(item.pathname)}`
}
