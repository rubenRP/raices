import { listSources } from '~~/server/services/sources'

export default defineEventHandler(async () => listSources(await useDb()))
