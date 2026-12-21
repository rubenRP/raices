import { citationPatchSchema } from '#shared/utils/schemas'
import { updateCitation } from '~~/server/services/sources'

export default defineEventHandler(async (event) => {
  const id = requireIdParam(event)
  const input = await readValidated(event, citationPatchSchema)
  return updateCitation(await useDb(), id, input, requestLocale(event))
})
