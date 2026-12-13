import { getPlace } from '~~/server/services/places'

export default defineEventHandler(async event => getPlace(await useDb(), requireIdParam(event)))
