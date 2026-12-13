import { getFamily } from '~~/server/services/people'

export default defineEventHandler(async event => getFamily(await useDb(), requireIdParam(event)))
