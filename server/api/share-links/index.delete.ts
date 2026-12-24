import { deleteAllShareLinks } from '~~/server/services/shares'

/** Withdraws every share link at once. */
export default defineEventHandler(async () => {
  await deleteAllShareLinks(await useDb())
  return { ok: true }
})
