import { z } from 'zod'
import { listCitations } from '~~/server/services/sources'

const querySchema = z.object({ sourceId: z.uuid().optional(), eventId: z.uuid().optional() })

export default defineEventHandler(async (event) => {
  const query = await getValidatedQuery(event, q => querySchema.parse(q))
  return listCitations(await useDb(), query, requestLocale(event))
})
