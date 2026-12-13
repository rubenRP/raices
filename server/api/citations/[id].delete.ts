import { deleteCitation } from '~~/server/services/sources'

export default defineEventHandler(async (event) => {
  await deleteCitation(await useDb(), requireIdParam(event))
  return { ok: true }
})
