import { isLocale, LOCALE_COOKIE } from '#shared/utils/locale'
import { defineNuxtPlugin, useRuntimeConfig, useState } from '#imports'

export type DemoStatus = 'starting' | 'ready' | 'failed'

/**
 * Puts the demo's backend in the place of the server: requests to /api, and clicks on its download
 * links, are answered in this page. It loads apart from the app, which shows its loading states
 * until the database is ready.
 */
export default defineNuxtPlugin({
  name: 'raices:demo',
  enforce: 'pre',
  setup(nuxtApp) {
    applyLanguageLink()

    const status = useState<DemoStatus>('demo-status', () => 'starting')
    const { baseURL } = useRuntimeConfig().app
    const backend = () => import('./backend')

    /** `/api/…` for our own API, wherever the site is published; else null. */
    function apiPath(url: URL): string | null {
      if (url.origin !== location.origin) return null
      const path = url.pathname.startsWith(baseURL) ? `/${url.pathname.slice(baseURL.length)}` : url.pathname
      return path.startsWith('/api/') && !path.startsWith('/api/_') ? path : null
    }

    const networkFetch = window.fetch.bind(window)
    window.fetch = async (input, init) => {
      const path = apiPath(new URL(input instanceof Request ? input.url : input, location.href))
      if (!path) return networkFetch(input, init)
      return (await backend()).respond(new Request(input, init), path)
    }

    document.addEventListener('click', (event) => {
      const link = event.target instanceof Element ? event.target.closest('a') : null
      if (!link?.href || !apiPath(new URL(link.href))) return
      event.preventDefault()
      void download(link.href)
    }, true)

    // After the locale plugin: the import writes its own notes in the language of the interface.
    nuxtApp.hook('app:mounted', async () => {
      try {
        await (await backend()).start()
        status.value = 'ready'
      } catch (error) {
        console.error('The demo could not start', error)
        status.value = 'failed'
      }
    })
  }
})

/** The landing page links to the demo in its own language: `?lang=es`. */
function applyLanguageLink() {
  const url = new URL(location.href)
  const lang = url.searchParams.get('lang')
  if (!isLocale(lang)) return
  document.cookie = `${LOCALE_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`
  // Dropped, or it would undo a later change of language in Settings.
  url.searchParams.delete('lang')
  history.replaceState(history.state, '', url)
}

async function download(href: string) {
  const response = await fetch(href)
  if (!response.ok) return
  const link = document.createElement('a')
  link.href = URL.createObjectURL(await response.blob())
  link.download = /filename="([^"]+)"/.exec(response.headers.get('content-disposition') ?? '')?.[1] ?? ''
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}
