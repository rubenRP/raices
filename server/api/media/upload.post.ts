import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'

const MAX_BYTES = 100 * 1024 * 1024

/**
 * Issues short-lived tokens so the browser uploads straight to the private Blob store
 * (Vercel functions cap request bodies at 4.5 MB, too small for scans). The session was already
 * checked by server/middleware/02.access.ts. The client registers the file with POST /api/media.
 */
export default defineEventHandler(async (event) => {
  const body = await readBody<HandleUploadBody>(event)
  if (body?.type !== 'blob.generate-client-token') {
    throw createError({ statusCode: 400, statusMessage: 'Petición de subida no válida.' })
  }
  return handleUpload({
    body,
    request: event.node.req,
    token: blobToken(),
    onBeforeGenerateToken: async (pathname) => {
      if (!pathname.startsWith('media/') || pathname.includes('..')) {
        throw createError({ statusCode: 400, statusMessage: 'Ruta no válida.' })
      }
      return { maximumSizeInBytes: MAX_BYTES, addRandomSuffix: false }
    }
  })
})
