import { taskInputSchema } from '#shared/utils/schemas'
import { createTask } from '~~/server/services/tasks'

export default defineEventHandler(async (event) => {
  const input = await readValidated(event, taskInputSchema)
  return createTask(await useDb(), input)
})
