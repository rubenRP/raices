import { getStats } from '~~/server/services/places'

export default defineEventHandler(async () => getStats(await useDb()))
