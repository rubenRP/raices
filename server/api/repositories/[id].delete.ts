import { deleteRepository } from '~~/server/services/sources'

export default defineEventHandler(async (event) => {
  await deleteRepository(await useDb(), requireIdParam(event))
  return { ok: true }
})
