import { citationInputSchema } from '#shared/utils/schemas'
import { createCitation } from '~~/server/services/sources'

export default defineEventHandler(async (event) => {
  const input = await readValidated(event, citationInputSchema)
  return createCitation(await useDb(), input, requestLocale(event))
})
