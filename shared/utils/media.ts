import type { MediaKind } from '../constants/domain'
import type { MediaLink } from '../types/api'
import type { DatePart, FuzzyDate } from './dates'

/**
 * Stored files are named by content: media/<sha256>.<ext>. The name never changes when the
 * metadata is edited, and the same file uploaded twice lands on the same key. The name people see
 * (downloads, detail panel) is built from the metadata instead, see mediaFileName().
 */
export const MEDIA_PATHNAME = /^media\/[0-9a-f]{64}\.[a-z0-9]{1,10}$/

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

const TITLE_NOUNS: Record<MediaKind, string> = {
  photo: 'Foto',
  certificate: 'Partida',
  document: 'Documento',
  other: 'Archivo'
}

type LinkLabel = Pick<MediaLink, 'label' | 'personId' | 'familyId'>

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  if (names.length > 3) return `${names.slice(0, 2).join(', ')} y ${names.length - 2} más`
  return `${names.slice(0, -1).join(', ')} y ${names.at(-1)}`
}

/**
 * Title to show: the one typed in the form, else one built from the kind and what the file is
 * linked to, e.g. "Foto de Ramona Álvarez" or "Partida: Bautismo de Juan Pérez". Uploads no
 * longer take the file name as title (it was "Screenshot 2026-…" or "IMG_1234" most of the time).
 */
export function mediaTitle(item: { title: string, kind: MediaKind, links?: LinkLabel[] }): string {
  const title = item.title.trim()
  if (title) return title
  const links = (item.links ?? []).filter(l => l.label)
  const people = links.filter(l => l.personId || l.familyId).map(l => l.label)
  const others = links.filter(l => !l.personId && !l.familyId).map(l => l.label)
  let text = TITLE_NOUNS[item.kind]
  if (people.length) text += ` de ${joinNames(people)}`
  if (others.length) text += `: ${joinNames(others)}`
  return text
}

/**
 * Human file name: "<date> <title>.<ext>" (title as in mediaTitle), with the date as
 * YYYY[-MM[-DD]] so names sort chronologically.
 */
export function mediaFileName(item: { title: string, kind: MediaKind, links?: LinkLabel[], date: FuzzyDate | null, pathname: string }): string {
  const date = item.date ? isoPart(item.date.start) : ''
  const title = mediaTitle(item)
    .replace(/[/\\:*?"<>|\p{Cc}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
  const base = [date, title].filter(Boolean).join(' ') || 'archivo'
  return `${base}.${fileExtension(item.pathname)}`
}
