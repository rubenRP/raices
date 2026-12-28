import { listPersonsWithNames } from '~~/server/services/people'

export default defineEventHandler(async () => listPersonsWithNames(await useDb()))
