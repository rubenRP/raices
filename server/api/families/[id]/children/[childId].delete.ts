import { removeChild } from '~~/server/services/people'

export default defineEventHandler(async (event) => {
  await removeChild(await useDb(), requireIdParam(event), requireIdParam(event, 'childId'))
  return { ok: true }
})
