import { gunzipSync } from 'node:zlib'
import { importGedcom } from '~~/server/services/gedcom'

/** Largest GEDCOM accepted once decompressed, in MB. */
const MAX_MB = 50
const MAX_BYTES = MAX_MB * 1024 * 1024

/**
 * Imports a GEDCOM file sent as the raw request body. The client gzips it (Vercel caps request
 * bodies at 4.5 MB, and GEDCOM text compresses about tenfold). `?dryRun=1` only reports what the
 * import would add.
 */
export default defineEventHandler(async (event) => {
  const body = await readRawBody(event, false)
  if (!body?.length) throw appError(400, 'gedcomMissing')
  let bytes: Uint8Array = body
  if (getRequestHeader(event, 'content-type')?.startsWith('application/gzip')) {
    try {
      bytes = gunzipSync(body, { maxOutputLength: MAX_BYTES })
    } catch {
      throw appError(400, 'gedcomTooLargeOrDamaged', { max: MAX_MB })
    }
  }
  if (bytes.length > MAX_BYTES) throw appError(400, 'gedcomTooLarge', { max: MAX_MB })
  return importGedcom(await useDb(), bytes, { dryRun: getQuery(event).dryRun === '1', locale: requestLocale(event) })
})
