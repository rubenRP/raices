import { getPersonDetail } from '~~/server/services/people'

export default defineEventHandler(async event => getPersonDetail(await useDb(), requireIdParam(event), requestLocale(event)))
