import { getCompleteness } from '~~/server/services/completeness'

export default defineEventHandler(async () => getCompleteness(await useDb()))
