import { deleteMedia } from '~~/server/services/media'

export default defineEventHandler(async (event) => {
  const pathname = await deleteMedia(await useDb(), requireIdParam(event))
  await deleteStoredFile(pathname).catch(error => console.error('Could not delete stored file', pathname, error))
  return { ok: true }
})
