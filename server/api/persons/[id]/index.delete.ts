import { deletePerson } from '~~/server/services/people'

export default defineEventHandler(async (event) => {
  await deletePerson(await useDb(), requireIdParam(event))
  return { ok: true }
})
