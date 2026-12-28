import type { Consistency, ConsistencyWarning } from '#shared/types/api'
import { warningKey, warningSubject } from '#shared/utils/consistency'

const reference = (warning: ConsistencyWarning) => ({ personId: warning.person.id, check: warning.check, subjectId: warningSubject(warning) })

/** Identifies a warning, for lists and to know which one is being saved. */
export const consistencyKey = (warning: ConsistencyWarning) => warningKey(reference(warning))

/** Facts of the whole tree that do not add up, and saying that one of them is right. */
export function useConsistency() {
  const api = useApi()
  const notify = useNotify()
  const { t } = useI18n()
  const { data, refresh } = useApiData<Consistency>('consistency', '/api/consistency', () => ({ warnings: [], dismissed: [] }))
  /** Keys of the warnings being dismissed or restored, to disable their buttons meanwhile. */
  const busy = ref(new Set<string>())

  async function save(warning: ConsistencyWarning, request: () => Promise<unknown>) {
    const key = consistencyKey(warning)
    busy.value = new Set(busy.value).add(key)
    try {
      await request()
      await refresh()
    } finally {
      busy.value = new Set([...busy.value].filter(k => k !== key))
    }
  }

  async function restore(warning: ConsistencyWarning) {
    const { personId, check, subjectId } = reference(warning)
    try {
      await save(warning, () => api(`/api/consistency/dismissals/${personId}/${check}/${subjectId}`, { method: 'DELETE' }))
    } catch (error) {
      notify.error(error, t('consistency.restoreFailed'))
    }
  }

  async function dismiss(warning: ConsistencyWarning) {
    try {
      await save(warning, () => api('/api/consistency/dismissals', { method: 'POST', body: reference(warning) }))
      notify.success(t('consistency.dismissed'), [
        { label: t('consistency.undo'), color: 'neutral', variant: 'outline', onClick: () => { void restore(warning) } }
      ])
    } catch (error) {
      notify.error(error, t('consistency.dismissFailed'))
    }
  }

  return { consistency: data, busy, dismiss, restore }
}
