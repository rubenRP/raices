import { listPersons } from '~~/server/services/people'

export default defineEventHandler(async () => listPersons(await useDb()))
