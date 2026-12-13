import { deleteTask } from '~~/server/services/tasks'

export default defineEventHandler(async (event) => {
  await deleteTask(await useDb(), requireIdParam(event))
  return { ok: true }
})
