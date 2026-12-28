import type { SearchResults } from '#shared/types/api'

const NOTHING: SearchResults = {
  places: { items: [], total: 0 },
  sources: { items: [], total: 0 },
  citations: { items: [], total: 0 }
}

/**
 * Places, sources and citations matching `term`, asked to the server a moment after the last key.
 * While it answers, the previous results stay, so the list does not flicker with every letter.
 */
export function useSearch(term: Ref<string>) {
  const api = useApi()
  const results = shallowRef(NOTHING)
  const searching = ref(false)
  const failed = ref(false)

  let timer: ReturnType<typeof setTimeout> | undefined
  let lastRequest = 0
  watch(() => term.value.trim(), (q) => {
    clearTimeout(timer)
    // Answers still on their way are for something else.
    const request = ++lastRequest
    if (q.length < 2) {
      results.value = NOTHING
      searching.value = failed.value = false
      return
    }
    searching.value = true
    timer = setTimeout(async () => {
      let found = NOTHING
      let error = false
      try {
        found = await api<SearchResults>('/api/search', { query: { q: q.slice(0, 200) } })
      } catch {
        error = true
      }
      if (request !== lastRequest) return
      results.value = found
      failed.value = error
      searching.value = false
    }, 200)
  })
  onScopeDispose(() => clearTimeout(timer))

  return { results, searching, failed }
}
