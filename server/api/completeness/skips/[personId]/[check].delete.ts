import { skipCheckSchema } from '#shared/utils/schemas'
import { restoreCheck } from '~~/server/services/completeness'

export default defineEventHandler(async (event) => {
  const parsed = skipCheckSchema.safeParse({ personId: getRouterParam(event, 'personId'), check: getRouterParam(event, 'check') })
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Dato no válido.' })
  await restoreCheck(await useDb(), parsed.data.personId, parsed.data.check)
  return { ok: true }
})
