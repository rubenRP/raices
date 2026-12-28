import { fileExtension, MAX_UPLOAD_MB, mediaPathname, sha256Hex } from '#shared/utils/media'

/** Without a Blob store: keeps an uploaded file in the uploads folder, named by its hash. */
export default defineEventHandler(async (event) => {
  if (storageMode() !== 'local') {
    throw appError(404, 'notAvailable')
  }
  // Before reading it: the whole body is held in memory. What surrounds the file takes under 1 MB.
  if (Number(getRequestHeader(event, 'content-length')) > (MAX_UPLOAD_MB + 1) * 1024 * 1024) {
    throw appError(413, 'fileTooLarge', { max: MAX_UPLOAD_MB })
  }
  const parts = await readMultipartFormData(event)
  const file = parts?.find(p => p.name === 'file' && p.filename)
  if (!file) throw appError(400, 'fileMissing')
  const contentType = file.type || 'application/octet-stream'
  const pathname = mediaPathname(await sha256Hex(file.data), fileExtension(file.filename!, contentType))
  await saveLocalFile(pathname, file.data)
  return { pathname, contentType, size: file.data.length }
})
