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

/**
 * Human file name from the metadata: "<date> <title>.<ext>", with the date as YYYY[-MM[-DD]] so
 * names sort chronologically. Falls back to "archivo" without a title.
 */
export function mediaFileName(item: { title: string, date: FuzzyDate | null, pathname: string }): string {
  const date = item.date ? isoPart(item.date.start) : ''
  const title = item.title
    .replace(/[/\\:*?"<>|\p{Cc}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
  const base = [date, title].filter(Boolean).join(' ') || 'archivo'
  return `${base}.${fileExtension(item.pathname)}`
}
