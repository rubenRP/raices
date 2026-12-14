import { mediaFileName } from '#shared/utils/media'
import type { FuzzyDate } from '#shared/utils/dates'
import { getMediaRow } from '~~/server/services/media'

const INLINE_TYPES = /^(image\/(png|jpe?g|gif|webp|avif|bmp|tiff)|application\/pdf)$/i

/** Streams a stored file after the session check in server/middleware/02.access.ts. */
export default defineEventHandler(async (event) => {
  const row = await getMediaRow(await useDb(), requireIdParam(event))
  const file = await readStoredFile(row.pathname)
  if (!file) throw createError({ statusCode: 404, statusMessage: 'El archivo no está en el almacenamiento.' })

  const fileName = mediaFileName({ title: row.title, date: row.date as FuzzyDate | null, pathname: row.pathname })
  // Images (except SVG) and PDFs can be shown inline. Anything else is forced to download and
  // sandboxed, so an uploaded HTML or SVG file can never run scripts on this origin. (A sandboxed
  // response would also stop Chrome from rendering PDFs, hence no CSP on the inline types.)
  const inlineSafe = INLINE_TYPES.test(row.contentType)
  const disposition = inlineSafe && !getQuery(event).download ? 'inline' : 'attachment'
  setResponseHeaders(event, {
    'content-type': row.contentType,
    'content-disposition': `${disposition}; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    'cache-control': 'private, max-age=3600',
    'x-content-type-options': 'nosniff'
  })
  if (!inlineSafe) {
    setResponseHeader(event, 'content-security-policy', 'default-src \'none\'; sandbox')
  }
  if (file.size !== null) setResponseHeader(event, 'content-length', file.size)
  return sendStream(event, file.stream)
})
