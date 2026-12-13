import { getMediaRow } from '~~/server/services/media'

/** Streams a stored file after the session check in server/middleware/02.access.ts. */
export default defineEventHandler(async (event) => {
  const row = await getMediaRow(await useDb(), requireIdParam(event))
  const file = await readStoredFile(row.pathname)
  if (!file) throw createError({ statusCode: 404, statusMessage: 'El archivo no está en el almacenamiento.' })

  const fileName = row.pathname.split('/').pop() ?? 'archivo'
  const disposition = getQuery(event).download ? 'attachment' : 'inline'
  setResponseHeaders(event, {
    'content-type': row.contentType,
    'content-disposition': `${disposition}; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    'cache-control': 'private, max-age=3600',
    'x-content-type-options': 'nosniff',
    // Uploaded SVG or HTML must never run scripts on this origin.
    'content-security-policy': 'default-src \'none\'; img-src \'self\' data:; style-src \'unsafe-inline\'; sandbox'
  })
  if (file.size !== null) setResponseHeader(event, 'content-length', file.size)
  return sendStream(event, file.stream)
})
