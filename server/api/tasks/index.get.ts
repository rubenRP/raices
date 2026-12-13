import { listTasks } from '~~/server/services/tasks'

export default defineEventHandler(async () => listTasks(await useDb()))
