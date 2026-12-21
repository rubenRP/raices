import { mediaInputSchema } from '#shared/utils/schemas'
import { createMedia } from '~~/server/services/media'

/** Registers a file already uploaded (to Vercel Blob or, locally, to .data/uploads). */
export default defineEventHandler(async (event) => {
  const input = await readValidated(event, mediaInputSchema)
  return createMedia(await useDb(), input, requestLocale(event))
})
