import { getDisplayLocale, type Locale } from '#shared/utils/locale'
import type { Fetcher } from '~~/server/services/geocoding'
import { appError } from '~~/server/utils/errors'
import { demoDb } from './database'

/**
 * Browser versions of the Nitro and h3 helpers the routes in server/api use. The module adds them
 * to those files as imports (NITRO_IMPORTS in ../../index.ts), where the server auto-imports them.
 */
export interface DemoEvent {
  params: Record<string, string>
  query: Record<string, string>
  headers: Headers
  body: Uint8Array | null
  responseHeaders: Headers
}

export type DemoHandler = (event: DemoEvent) => unknown

export const defineEventHandler = (handler: DemoHandler) => handler
export const getQuery = (event: DemoEvent) => event.query
export const getRouterParam = (event: DemoEvent, name: string) => event.params[name]
export const getRequestHeader = (event: DemoEvent, name: string) => event.headers.get(name) ?? undefined
export const readRawBody = async (event: DemoEvent) => event.body ?? undefined

export async function readBody(event: DemoEvent): Promise<unknown> {
  return event.body?.length ? JSON.parse(new TextDecoder().decode(event.body)) : undefined
}

export async function getValidatedQuery<T>(event: DemoEvent, validate: (query: unknown) => T): Promise<T> {
  try {
    return validate(event.query)
  } catch {
    throw appError(400, 'invalidValue')
  }
}

export function setResponseHeader(event: DemoEvent, name: string, value: string | number) {
  event.responseHeaders.set(name, String(value))
}

export const useDb = demoDb
export const requestLocale = (): Locale => getDisplayLocale()

/** Straight from the browser: both geocoders allow requests from any site. */
export const geocodeFetcher: Fetcher = (url, query) => $fetch(url, { query, timeout: 6000 }) as Promise<never>

export async function deleteStoredFile(): Promise<void> {}
