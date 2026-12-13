import { getGraph } from '~~/server/services/people'

export default defineEventHandler(async () => getGraph(await useDb()))
