import { shareLinkInputSchema } from '#shared/utils/schemas'
import { createShareLink } from '~~/server/services/shares'

export default defineEventHandler(async (event) => {
  const input = await readValidated(event, shareLinkInputSchema)
  return createShareLink(await useDb(), input, requestLocale(event))
})
