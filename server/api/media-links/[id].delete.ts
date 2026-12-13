import { removeMediaLink } from '~~/server/services/media'

export default defineEventHandler(async (event) => {
  await removeMediaLink(await useDb(), requireIdParam(event))
  return { ok: true }
})
