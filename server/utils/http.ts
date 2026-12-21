import type { H3Event } from 'h3'
import { z } from 'zod'

/**
 * Reads and validates the JSON body, answering 400 with the first problem. Custom messages in
 * shared/utils/schemas.ts are error codes, so the client can show them in its language; Zod's own
 * messages (English) go through as the detail of `invalidData`.
 */
export async function readValidated<T extends z.ZodType>(event: H3Event, schema: T): Promise<z.infer<T>> {
  const body = await readBody(event)
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const message = issue?.message ?? ''
    if (isErrorCode(message)) throw appError(400, message)
    const where = issue?.path.length ? `${issue.path.join('.')}: ` : ''
    throw appError(400, 'invalidData', { detail: `${where}${message}` })
  }
  return parsed.data
}

const uuidSchema = z.uuid()

/** Reads a uuid route parameter or answers 400. */
export function requireIdParam(event: H3Event, name = 'id'): string {
  const value = getRouterParam(event, name)
  if (!uuidSchema.safeParse(value).success) {
    throw appError(400, 'invalidId')
  }
  return value!
}
