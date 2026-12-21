import { createError } from 'h3'
import messages from '../../i18n/locales/en/errors'

export type ErrorCode = keyof typeof messages
export type ErrorParams = Record<string, string | number>

/** Fills `{name}` placeholders of a catalog message. */
function fill(template: string, params: ErrorParams): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match))
}

export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === 'string' && Object.hasOwn(messages, value)
}

/**
 * An HTTP error the client can show in either language: `data.code` names a message of the
 * `errors` catalog (i18n/locales/<lang>/errors.ts), `data.params` fills it, and statusMessage
 * carries the English text for logs and other API clients. `throw appError(404, 'personNotFound')`.
 */
export function appError(statusCode: number, code: ErrorCode, params: ErrorParams = {}) {
  return createError({ statusCode, statusMessage: fill(messages[code], params), data: { code, params } })
}
