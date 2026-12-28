import type { ButtonProps } from '@nuxt/ui'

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

interface ApiErrorShape {
  data?: { statusMessage?: string, message?: string, data?: { code?: string, params?: Record<string, string | number> } }
  statusMessage?: string
  message?: string
}

/**
 * Returns a function that turns an API error into a message in the interface language. The server
 * sends a code from the `errors` messages (server/utils/errors.ts) plus English text as a fallback.
 * Call it during setup; the returned function can be used anywhere.
 */
export function useErrorMessage() {
  const { t, te } = useI18n()
  return (error: unknown): string => {
    const e = error as ApiErrorShape | null
    const code = e?.data?.data?.code
    if (code && te(`errors.${code}`)) return t(`errors.${code}`, e?.data?.data?.params ?? {})
    return e?.data?.statusMessage || e?.data?.message || e?.statusMessage || t('errors.generic')
  }
}

export function useNotify() {
  const toast = useToast()
  const { t } = useI18n()
  const errorMessage = useErrorMessage()
  return {
    /** Returns the id of the message, to take it down early. */
    success(title: string, actions?: ButtonProps[]) {
      return toast.add({ title, actions, color: 'success', icon: 'i-lucide-check' }).id
    },
    /** `title` defaults to «No se ha podido guardar» / "Could not save". */
    error(error: unknown, title?: string) {
      toast.add({ title: title ?? t('common.saveFailed'), description: errorMessage(error), color: 'error', icon: 'i-lucide-triangle-alert' })
    }
  }
}
