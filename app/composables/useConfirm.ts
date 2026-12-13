import { AppConfirmModal } from '#components'

/** `await confirm({ title })` resolves true when the user confirms. */
export function useConfirm() {
  const overlay = useOverlay()
  const modal = overlay.create(AppConfirmModal)
  return async (props: { title: string, description?: string, confirmLabel?: string, danger?: boolean }): Promise<boolean> => {
    const instance = modal.open(props)
    return Boolean(await instance.result)
  }
}
