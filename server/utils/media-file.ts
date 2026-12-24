import type { H3Event } from 'h3'
import type { MediaItem } from '../../shared/types/api'
import type { Locale } from '../../shared/utils/locale'
import { mediaFileName } from '../../shared/utils/media'

const INLINE_TYPES = /^(image\/(png|jpe?g|gif|webp|avif|bmp|tiff)|application\/pdf)$/i

/** Streams a stored file. The caller has checked that whoever asks may see it. */
export async function sendMediaFile(event: H3Event, media: MediaItem, locale: Locale) {
  const file = await readStoredFile(media.pathname)
  if (!file) throw appError(404, 'fileNotInStorage')

  const fileName = mediaFileName(media, locale)
  // Images (except SVG) and PDFs can be shown inline. Anything else is forced to download and
  // sandboxed, so an uploaded HTML or SVG file can never run scripts on this origin. (A sandboxed
  // response would also stop Chrome from rendering PDFs, hence no CSP on the inline types.)
  const inlineSafe = INLINE_TYPES.test(media.contentType)
  const disposition = inlineSafe && !getQuery(event).download ? 'inline' : 'attachment'
  setResponseHeaders(event, {
    'content-type': media.contentType,
    'content-disposition': `${disposition}; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    'cache-control': 'private, max-age=3600',
    'x-content-type-options': 'nosniff'
  })
  if (!inlineSafe) {
    setResponseHeader(event, 'content-security-policy', 'default-src \'none\'; sandbox')
  }
  if (file.size !== null) setResponseHeader(event, 'content-length', file.size)
  return sendStream(event, file.stream)
}
