import { deleteSource } from '~~/server/services/sources'

export default defineEventHandler(async (event) => {
  await deleteSource(await useDb(), requireIdParam(event))
  return { ok: true }
})
