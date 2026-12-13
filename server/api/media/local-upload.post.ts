/** Local development only: stores an uploaded file under .data/uploads. */
export default defineEventHandler(async (event) => {
  if (storageMode() !== 'local') {
    throw createError({ statusCode: 404, statusMessage: 'No disponible.' })
  }
  const parts = await readMultipartFormData(event)
  const file = parts?.find(p => p.name === 'file' && p.filename)
  if (!file) throw createError({ statusCode: 400, statusMessage: 'Falta el archivo.' })
  const pathname = newMediaPathname(file.filename!)
  await saveLocalFile(pathname, file.data)
  return { pathname, contentType: file.type || 'application/octet-stream', size: file.data.length }
})
