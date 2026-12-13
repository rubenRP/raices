import type { Repository, SourceWithRepository } from '#shared/types/api'

export function useSources() {
  const { data, pending, refresh } = useApiData<SourceWithRepository[]>('sources', '/api/sources', () => [])
  return { sources: data, pending, refresh }
}

export function useRepositories() {
  const { data, pending, refresh } = useApiData<Repository[]>('repositories', '/api/repositories', () => [])
  return { repositories: data, pending, refresh }
}
