import type { ShareLink } from '#shared/types/api'
import type { ShareLinkInput } from '#shared/utils/schemas'

/** The share links there are, to list, make and withdraw them. */
export function useShareLinks() {
  const api = useApi()
  const { data: links, refresh } = useApiData<ShareLink[]>('share-links', '/api/share-links', () => [])

  async function createLink(input: ShareLinkInput) {
    await api('/api/share-links', { method: 'POST', body: input })
    await refresh()
  }

  async function deleteLink(id: string) {
    await api(`/api/share-links/${id}`, { method: 'DELETE' })
    await refresh()
  }

  async function deleteAllLinks() {
    await api('/api/share-links', { method: 'DELETE' })
    await refresh()
  }

  return { links, createLink, deleteLink, deleteAllLinks }
}
