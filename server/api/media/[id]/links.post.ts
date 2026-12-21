import { mediaLinkTargetSchema } from '#shared/utils/schemas'
import { addMediaLink, getMediaRow } from '~~/server/services/media'

export default defineEventHandler(async (event) => {
  const id = requireIdParam(event)
  const input = await readValidated(event, mediaLinkTargetSchema)
  const db = await useDb()
  await getMediaRow(db, id)
  return addMediaLink(db, id, input, requestLocale(event))
})
