import { fileExtension, mediaPathname, sha256Hex } from '#shared/utils/media'

/** Local development only: stores an uploaded file under .data/uploads, named by its hash. */
export default defineEventHandler(async (event) => {
  if (storageMode() !== 'local') {
    throw appError(404, 'notAvailable')
  }
  const parts = await readMultipartFormData(event)
  const file = parts?.find(p => p.name === 'file' && p.filename)
  if (!file) throw appError(400, 'fileMissing')
  const contentType = file.type || 'application/octet-stream'
  const pathname = mediaPathname(await sha256Hex(file.data), fileExtension(file.filename!, contentType))
  await saveLocalFile(pathname, file.data)
  return { pathname, contentType, size: file.data.length }
})
