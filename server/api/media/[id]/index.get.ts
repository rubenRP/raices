import { getMedia } from '~~/server/services/media'

export default defineEventHandler(async event => getMedia(await useDb(), requireIdParam(event), requestLocale(event)))
