import { gunzipSync } from 'node:zlib'
import { importGedcom } from '~~/server/services/gedcom'

/** Largest GEDCOM accepted once decompressed. */
const MAX_BYTES = 50 * 1024 * 1024

/**
 * Imports a GEDCOM file sent as the raw request body. The client gzips it (Vercel caps request
 * bodies at 4.5 MB, and GEDCOM text compresses about tenfold). `?dryRun=1` only reports what the
 * import would add.
 */
export default defineEventHandler(async (event) => {
  const body = await readRawBody(event, false)
  if (!body?.length) throw createError({ statusCode: 400, statusMessage: 'Falta el archivo GEDCOM.' })
  let bytes: Uint8Array = body
  if (getRequestHeader(event, 'content-type')?.startsWith('application/gzip')) {
    try {
      bytes = gunzipSync(body, { maxOutputLength: MAX_BYTES })
    } catch {
      throw createError({ statusCode: 400, statusMessage: 'El archivo es demasiado grande o está dañado (máximo 50 MB).' })
    }
  }
  if (bytes.length > MAX_BYTES) throw createError({ statusCode: 400, statusMessage: 'El archivo es demasiado grande (máximo 50 MB).' })
  return importGedcom(await useDb(), bytes, { dryRun: getQuery(event).dryRun === '1' })
})
