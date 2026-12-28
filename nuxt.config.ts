import { FALLBACK_LOCALE, LOCALE_COOKIE } from './shared/utils/locale'

/** Spanish paths of the first version, still redirected so old bookmarks keep working. */
const OLD_PATHS: Record<string, string> = {
  '/personas': '/people',
  '/arbol/pedigri': '/tree/pedigree',
  '/arbol/abanico': '/tree/fan',
  '/arbol': '/tree',
  '/cronologia': '/timeline',
  '/lugares': '/places',
  '/fuentes': '/sources',
  '/archivos': '/media',
  '/tareas': '/tasks',
  '/ajustes': '/settings',
  '/sin-acceso': '/no-access'
}

/** The public demo, a static build without server or login (modules/demo). */
const demo = process.env.RAICES_DEMO === 'true'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@nuxt/eslint', '@nuxt/ui', ...(demo ? [] : ['@clerk/nuxt']), '@nuxtjs/i18n'],

  // Apart from the normal build, whose types and output it would overwrite.
  ...(demo && { buildDir: '.nuxt/demo', nitro: { output: { dir: '.output/demo' } } }),

  // Private single-user app: render on the client only. The Nitro API still runs on the server.
  ssr: false,

  devtools: { enabled: true },

  app: {
    head: {
      title: 'Raíces',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'robots', content: 'noindex, nofollow' },
        { name: 'theme-color', content: '#9b2c1f' },
        // Home-screen name on iOS; Android and desktop read it from the manifest.
        { name: 'apple-mobile-web-app-title', content: 'Raíces' }
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        // iOS ignores the manifest icons and the SVG favicon: it needs a square PNG it rounds itself.
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/site.webmanifest' }
      ]
    }
  },

  css: ['~/assets/css/main.css'],

  runtimeConfig: {
    /** Comma-separated list of emails allowed to use the app. Empty means nobody (fail closed). */
    allowedEmails: '',
    /** Local development only: skip Clerk on /api. Ignored in production builds. */
    devAuthBypass: false,
    /**
     * Postgres connection string, Neon or any other (NUXT_DATABASE_URL, or DATABASE_URL as set by the
     * Vercel–Neon integration; read at runtime in server/utils/env.ts). Empty in local development
     * means "use embedded PGlite".
     */
    databaseUrl: '',
    /** Vercel Blob read-write token (NUXT_BLOB_TOKEN or BLOB_READ_WRITE_TOKEN). Empty locally means ".data/uploads". */
    blobToken: '',
    /** Folder for uploaded files instead of Vercel Blob, on a server of your own (NUXT_UPLOADS_DIR). */
    uploadsDir: '',
    public: {
      /** Mirrors devAuthBypass for the client route guard (NUXT_PUBLIC_DEV_AUTH_BYPASS). Dev only. */
      devAuthBypass: false
    }
  },

  routeRules: {
    '/api/**': { cache: false, headers: { 'cache-control': 'private, no-store' } },
    ...Object.fromEntries(Object.entries(OLD_PATHS).flatMap(([from, to]) => [
      [from, { redirect: { to, statusCode: 301 } }],
      [`${from}/**`, { redirect: { to: `${to}/**`, statusCode: 301 } }]
    ]))
  },

  compatibilityDate: '2026-12-01',

  typescript: {
    tsConfig: {
      // Components in subfolders get the folder as a prefix (source/CitationForm.vue is
      // <SourceCitationForm>). Fail typecheck on a tag that resolves to no component instead of
      // rendering nothing at runtime.
      vueCompilerOptions: { checkUnknownComponents: true }
    }
  },

  clerk: {
    signInUrl: '/login',
    signUpUrl: '/login',
    signInFallbackRedirectUrl: '/',
    signUpFallbackRedirectUrl: '/',
    skipServerMiddleware: true
  },

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  },

  i18n: {
    // One set of paths for every language: the language is a per-browser choice, kept in a cookie
    // the server also reads (server/utils/locale.ts).
    strategy: 'no_prefix',
    defaultLocale: FALLBACK_LOCALE,
    locales: [
      { code: 'es', language: 'es', name: 'Español', file: 'es/index.ts' },
      { code: 'en', language: 'en', name: 'English', file: 'en/index.ts' }
    ],
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: LOCALE_COOKIE,
      redirectOn: 'root',
      fallbackLocale: FALLBACK_LOCALE
    }
  },

  icon: {
    // The icons of the event types are named in shared/constants/domain.ts.
    clientBundle: { scan: { globInclude: ['**/*.vue', 'shared/**/*.ts'] } }
  }
})
