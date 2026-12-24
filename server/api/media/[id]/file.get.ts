import { getMedia } from '~~/server/services/media'

/** Streams a stored file after the session check in server/middleware/02.access.ts. */
export default defineEventHandler(async (event) => {
  const locale = requestLocale(event)
  return sendMediaFile(event, await getMedia(await useDb(), requireIdParam(event), locale), locale)
})
