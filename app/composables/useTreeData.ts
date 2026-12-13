import type { AppSettings, Graph, PersonSummary } from '#shared/types/api'
import { compareByName } from '#shared/utils/names'

/** Every person (summaries), shared by pickers and lists. Refetch with `invalidateTree()`. */
export function usePersons() {
  const { data, pending, error, refresh } = useApiData<PersonSummary[]>('persons', '/api/persons', () => [])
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
  const { data, refresh } = useApiData<AppSettings>('settings', '/api/settings', () => ({ homePersonId: null }))
  async function setHomePerson(homePersonId: string | null) {
    await useApi()('/api/settings', { method: 'PUT', body: { homePersonId } })
    await Promise.all([refresh(), refreshNuxtData('completeness')])
  }
  return { settings: data, setHomePerson, refresh }
}

/** Refetch the shared lists after a change to people, families, events or citations. */
export async function invalidateTree() {
  await refreshNuxtData(['persons', 'graph', 'stats', 'completeness'])
}
