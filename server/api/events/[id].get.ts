import { getEvent } from '~~/server/services/events'

export default defineEventHandler(async event => getEvent(await useDb(), requireIdParam(event)))
