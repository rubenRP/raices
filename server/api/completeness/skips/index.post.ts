import { skipCheckSchema } from '#shared/utils/schemas'
import { skipCheck } from '~~/server/services/completeness'

export default defineEventHandler(async (event) => {
  const { personId, check } = await readValidated(event, skipCheckSchema)
  await skipCheck(await useDb(), personId, check)
  return { ok: true }
})
