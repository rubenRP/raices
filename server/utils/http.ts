import type { H3Event } from 'h3'
import { z } from 'zod'

/** Reads and validates the JSON body, answering 400 with the first problem in Spanish. */
export async function readValidated<T extends z.ZodType>(event: H3Event, schema: T): Promise<z.infer<T>> {
  const body = await readBody(event)
  const parsed = schema.safeParse(body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const where = issue?.path.length ? `${issue.path.join('.')}: ` : ''
    throw createError({ statusCode: 400, statusMessage: `Datos no válidos. ${where}${issue?.message ?? ''}`.trim() })
  }
  return parsed.data
}

const uuidSchema = z.uuid()

/** Reads a uuid route parameter or answers 400. */
export function requireIdParam(event: H3Event, name = 'id'): string {
  const value = getRouterParam(event, name)
  if (!uuidSchema.safeParse(value).success) {
    throw createError({ statusCode: 400, statusMessage: 'Identificador no válido.' })
  }
  return value!
}

export function notFound(what = 'El elemento'): never {
  throw createError({ statusCode: 404, statusMessage: `${what} no existe.` })
}
