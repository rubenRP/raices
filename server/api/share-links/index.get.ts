import { listShareLinks } from '~~/server/services/shares'

export default defineEventHandler(async event => listShareLinks(await useDb(), requestLocale(event)))
