import { handleUploadPresigned, type HandleUploadPresignedBody } from '@vercel/blob/client'
import { issueSignedToken } from '@vercel/blob'
import { MEDIA_PATHNAME } from '#shared/utils/media'

const MAX_BYTES = 100 * 1024 * 1024

/**
 * Issues a short-lived presigned URL so the browser uploads straight to the private Blob store
 * (Vercel functions cap request bodies at 4.5 MB, too small for scans). Presigned uploads work with
 * both a read-write token and OIDC (BLOB_STORE_ID), unlike client tokens, which need the former.
 * The session was already checked by server/middleware/02.access.ts. The client registers the file
 * with POST /api/media, so upload-completed callbacks are never used.
 */
export default defineEventHandler(async (event) => {
  const body = await readBody<HandleUploadPresignedBody>(event)
  if (body?.type !== 'blob.generate-presigned-url') {
    throw createError({ statusCode: 400, statusMessage: 'Petición de subida no válida.' })
  }
  return handleUploadPresigned({
    body,
    request: event.node.req,
    // Only verifies upload-completed callbacks, which this route rejects above.
    webhookPublicKey: 'unused',
    getSignedToken: async (pathname) => {
      if (!MEDIA_PATHNAME.test(pathname)) {
        throw createError({ statusCode: 400, statusMessage: 'Ruta no válida.' })
      }
      const token = await issueSignedToken({
        ...blobAuth(),
        pathname,
        operations: ['put'],
        maximumSizeInBytes: MAX_BYTES
      })
      return {
        token,
        urlOptions: {
          maximumSizeInBytes: MAX_BYTES,
          addRandomSuffix: false,
          // The key is the content hash, so a repeated upload writes the same bytes.
          allowOverwrite: true
        }
      }
    }
  })
})
