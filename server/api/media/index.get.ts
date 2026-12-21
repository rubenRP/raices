import { z } from 'zod'
import { MEDIA_KINDS } from '#shared/constants/domain'
import { listMedia } from '~~/server/services/media'

const querySchema = z.object({
  personId: z.uuid().optional(),
  eventId: z.uuid().optional(),
  sourceId: z.uuid().optional(),
  kind: z.enum(MEDIA_KINDS).optional()
})

export default defineEventHandler(async (event) => {
  const query = await getValidatedQuery(event, q => querySchema.parse(q))
  return listMedia(await useDb(), query, requestLocale(event))
})
