import { deleteName } from '~~/server/services/people'

export default defineEventHandler(async (event) => {
  await deleteName(await useDb(), requireIdParam(event))
  return { ok: true }
})
