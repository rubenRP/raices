import { taskPatchSchema } from '#shared/utils/schemas'
import { updateTask } from '~~/server/services/tasks'

export default defineEventHandler(async (event) => {
  const id = requireIdParam(event)
  const input = await readValidated(event, taskPatchSchema)
  return updateTask(await useDb(), id, input)
})
