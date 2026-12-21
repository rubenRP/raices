import { getCompleteness } from '~~/server/services/completeness'

export default defineEventHandler(async event => getCompleteness(await useDb(), requestLocale(event)))
