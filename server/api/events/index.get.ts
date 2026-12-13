import { z } from 'zod'
import { listEvents } from '~~/server/services/events'

const querySchema = z.object({
  personId: z.uuid().optional(),
  placeId: z.uuid().optional(),
  mapped: z.enum(['1', 'true']).optional()
})

export default defineEventHandler(async (event) => {
  const query = await getValidatedQuery(event, q => querySchema.parse(q))
  return listEvents(await useDb(), { personId: query.personId, placeId: query.placeId, mappedOnly: !!query.mapped })
})
