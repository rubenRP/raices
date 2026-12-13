import { deleteFamily } from '~~/server/services/people'

export default defineEventHandler(async (event) => {
  await deleteFamily(await useDb(), requireIdParam(event))
  return { ok: true }
})
