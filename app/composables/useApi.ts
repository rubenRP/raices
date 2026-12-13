/** `$fetch` for /api routes with the 401/403 handling of plugins/api.ts. */
export function useApi() {
  return useNuxtApp().$api
}

/**
 * Loads an /api resource into shared async data. `key` may be a getter for per-item pages; the
 * data refetches when it changes. `refreshNuxtData(key)` refetches it from anywhere.
 */
export function useApiData<T>(key: string | (() => string), url: string | (() => string), defaultValue: () => T) {
  const api = useApi()
  return useAsyncData(key, () => api<T>(toValue(url)), { default: defaultValue })
}

/** Spanish message from an API error, falling back to a generic one. */
export function errorMessage(error: unknown): string {
  const e = error as { data?: { statusMessage?: string, message?: string }, statusMessage?: string, message?: string }
  return e?.data?.statusMessage || e?.data?.message || e?.statusMessage || 'Algo ha fallado. Inténtalo de nuevo.'
}

export function useNotify() {
  const toast = useToast()
  return {
    success(title: string) {
      toast.add({ title, color: 'success', icon: 'i-lucide-check' })
    },
    error(error: unknown, title = 'No se ha podido guardar') {
      toast.add({ title, description: errorMessage(error), color: 'error', icon: 'i-lucide-triangle-alert' })
    }
  }
}
