import type { Fetcher } from '../services/geocoding'

/** Fetcher for the public geocoders, identified as this app (no user data in the headers). */
export function geocodeFetcher<T>(url: string, query: Record<string, string | number | string[]>): Promise<T> {
  return $fetch<T>(url, {
    query,
    headers: { 'user-agent': 'raices-genealogy-app/1.0' },
    timeout: 6000
  }) as Promise<T>
}

geocodeFetcher satisfies Fetcher
