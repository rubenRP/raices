import { deleteShareLink } from '~~/server/services/shares'

export default defineEventHandler(async (event) => {
  await deleteShareLink(await useDb(), requireIdParam(event))
  return { ok: true }
})
