import { dismissedWarningSchema } from '#shared/utils/schemas'
import { restoreWarning } from '~~/server/services/consistency'

export default defineEventHandler(async (event) => {
  const parsed = dismissedWarningSchema.safeParse({
    personId: getRouterParam(event, 'personId'),
    check: getRouterParam(event, 'check'),
    subjectId: getRouterParam(event, 'subjectId')
  })
  if (!parsed.success) throw appError(400, 'invalidValue')
  await restoreWarning(await useDb(), parsed.data)
  return { ok: true }
})
