import { z } from 'zod'
import { search } from '~~/server/services/search'

const querySchema = z.object({ q: z.string().trim().min(2).max(200) })

/** Places, sources and citations for the search palette. People are searched in the client. */
export default defineEventHandler(async (event) => {
  const { q } = await getValidatedQuery(event, query => querySchema.parse(query))
  return search(await useDb(), q, requestLocale(event))
})
