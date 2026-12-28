import { getConsistency } from '~~/server/services/consistency'

export default defineEventHandler(async () => getConsistency(await useDb()))
