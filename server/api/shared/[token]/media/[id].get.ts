import { getSharedMedia } from '~~/server/services/shares'

/** A photo or document of a share link. Public, like the link: only files that it shows. */
export default defineEventHandler(async (event) => {
  const locale = requestLocale(event)
  const media = await getSharedMedia(await useDb(), getRouterParam(event, 'token') ?? '', requireIdParam(event), locale)
  return sendMediaFile(event, media, locale)
})
