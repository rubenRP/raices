import type { InjectionKey } from 'vue'

const SHARE_TOKEN: InjectionKey<string> = Symbol('share-token')

/** For the page of a share link: what is drawn under it loads its photos through the link. */
export function provideShareToken(token: string) {
  provide(SHARE_TOKEN, token)
}

/** Returns a function that gives the URL of a stored file, by session or by share link. */
export function useMediaUrl() {
  const token = inject(SHARE_TOKEN, null)
  return (mediaId: string) => (token ? `/api/shared/${token}/media/${mediaId}` : `/api/media/${mediaId}/file`)
}
