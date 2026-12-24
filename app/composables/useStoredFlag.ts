/**
 * An on/off display preference kept in this browser's local storage. Where storage is blocked or
 * full it still works, for as long as the page is open.
 */
export function useStoredFlag(key: string) {
  const name = `raices:${key}`
  const flag = ref(false)
  try {
    flag.value = localStorage.getItem(name) === '1'
  } catch { /* Storage is blocked: start switched off. */ }

  watch(flag, (value) => {
    try {
      localStorage.setItem(name, value ? '1' : '0')
    } catch { /* Not remembered, but the switch works. */ }
  }, { flush: 'sync' })
  return flag
}
