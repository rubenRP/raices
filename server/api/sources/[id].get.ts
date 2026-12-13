import { getSource } from '~~/server/services/sources'

export default defineEventHandler(async event => getSource(await useDb(), requireIdParam(event)))
