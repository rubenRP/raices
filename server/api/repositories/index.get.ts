import { listRepositories } from '~~/server/services/sources'

export default defineEventHandler(async () => listRepositories(await useDb()))
