import { dismissedWarningSchema } from '#shared/utils/schemas'
import { dismissWarning } from '~~/server/services/consistency'

export default defineEventHandler(async (event) => {
  const warning = await readValidated(event, dismissedWarningSchema)
  await dismissWarning(await useDb(), warning)
  return { ok: true }
})
