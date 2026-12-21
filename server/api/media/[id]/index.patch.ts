import { mediaPatchSchema } from '#shared/utils/schemas'
import { updateMedia } from '~~/server/services/media'

export default defineEventHandler(async (event) => {
  const id = requireIdParam(event)
  const input = await readValidated(event, mediaPatchSchema)
  return updateMedia(await useDb(), id, input, requestLocale(event))
})
