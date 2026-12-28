import type { AppSettings, Graph, PersonListItem } from '#shared/types/api'
import { getDisplayLocale } from '#shared/utils/locale'
import { compareByName } from '#shared/utils/names'
import { resolveDefaultCountry } from '#shared/utils/places'

/** Every person (summaries and other names), shared by pickers, lists and the search. Refetch with `invalidateTree()`. */
export function usePersons() {
  const { data, pending, error, refresh } = useApiData<PersonListItem[]>('persons', '/api/persons', () => [])
  const sorted = computed(() => [...data.value].sort(compareByName))
  const byId = computed(() => new Map(data.value.map(p => [p.id, p])))
  return { persons: sorted, byId, pending, error, refresh }
}

/** Whole-tree graph for the charts. */
export function useGraph() {
  const { data, pending, error, refresh } = useApiData<Graph>('graph', '/api/graph', () => ({ persons: [], families: [] }))
  return { graph: data, pending, error, refresh }
}

export function useAppSettings() {
  const api = useApi()
  const { data, refresh } = useApiData<AppSettings>('settings', '/api/settings', () => ({ homePersonId: null, defaultCountry: null }))
  /** Country of places entered without one (see `resolveDefaultCountry`). */
  const defaultCountry = computed(() => resolveDefaultCountry(data.value.defaultCountry, getDisplayLocale()))
  async function saveSettings(patch: Partial<AppSettings>) {
    await api('/api/settings', { method: 'PUT', body: patch })
    await refresh()
  }
  async function setHomePerson(homePersonId: string | null) {
    await saveSettings({ homePersonId })
    await refreshNuxtData(['completeness', 'consistency'])
  }
  return { settings: data, defaultCountry, saveSettings, setHomePerson, refresh }
}

/**
 * Id of the root person, for the avatars and chart cards that mark them. These are drawn by the
 * hundred, and `useAppSettings()` fetches on every mount, so this only reads what the layout loaded.
 */
export function useHomePersonId() {
  const { data } = useNuxtData<AppSettings>('settings')
  return computed(() => data.value?.homePersonId ?? null)
}

/** Refetch the shared lists after a change to people, families, events or citations. */
export async function invalidateTree() {
  await refreshNuxtData(['persons', 'graph', 'stats', 'completeness', 'consistency'])
}
