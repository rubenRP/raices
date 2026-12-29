import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { addComponent, addImports, addPlugin, addVitePlugin, createResolver, defineNuxtModule } from '@nuxt/kit'
import { sortRoutes, toRoute } from './runtime/backend/router'

/**
 * Routes the demo cannot serve: it keeps no files, and has no sign-in. runtime/backend/index.ts
 * answers the upload ones.
 */
const LEFT_OUT_ROUTES = new Set([
  'session/index.get.ts',
  'session/index.post.ts',
  'session/index.delete.ts',
  'media/upload.post.ts',
  'media/upload-config.get.ts',
  'media/local-upload.post.ts',
  'media/[id]/file.get.ts',
  'shared/[token]/media/[id].get.ts'
])

/** What the server code takes from Nitro's auto-imports, from the browser versions instead. */
const NITRO_IMPORTS = [
  'defineEventHandler', 'getQuery', 'getRequestHeader', 'getRouterParam', 'getValidatedQuery', 'readBody',
  'readRawBody', 'setResponseHeader', 'useDb', 'requestLocale', 'geocodeFetcher', 'deleteStoredFile'
]

/**
 * The public demo (`npm run build:demo`): the real app as a static site, with the example family.
 * There is no server and no login. The API routes and services of server/ run in the visitor's
 * browser on an in-memory PGlite, behind a `fetch` that answers /api itself.
 *
 * Without RAICES_DEMO=true this module does nothing.
 */
export default defineNuxtModule({
  meta: { name: 'raices-demo' },
  setup(_options, nuxt) {
    if (process.env.RAICES_DEMO !== 'true') return

    const { resolve } = createResolver(import.meta.url)
    const { rootDir } = nuxt.options

    // modules/clerk.ts leaves Clerk out. useSignInMode() keeps the app from using it here, but what it
    // names has to exist.
    addImports(['useAuth', 'useClerk', 'updateClerkOptions'].map(name => ({ name, from: resolve('runtime/clerk') })))
    for (const name of ['SignIn', 'UserButton']) addComponent({ name, filePath: resolve('runtime/DemoNothing.vue') })
    nuxt.options.alias['#clerk-plugin'] = resolve('runtime/clerk')

    addPlugin({ src: resolve('runtime/plugin'), mode: 'client', order: -50 })
    nuxt.hook('app:resolve', (app) => {
      app.mainComponent = resolve('runtime/DemoApp.vue')
    })

    // GitHub Pages has no rewrites, so the route goes in the hash.
    nuxt.options.router.options.hashMode = true
    nuxt.options.routeRules = {}
    // Nitro only prerenders the shell: server/ goes in the client bundle, so keep it from scanning it.
    nuxt.hook('nitro:config', (config) => {
      config.srcDir = resolve('runtime')
      config.scanDirs = []
    })

    // The site is not at the root of its domain. It is not installable either: no manifest.
    const { head, baseURL } = nuxt.options.app
    head.link = head.link?.filter(link => link.rel === 'icon').map(link => ({ ...link, href: `${baseURL}favicon.svg` }))

    const apiDir = join(rootDir, 'server/api')
    const httpUtils = join(rootDir, 'server/utils/http.ts')

    addVitePlugin({
      name: 'raices:demo-backend',
      enforce: 'pre',
      config: () => ({ optimizeDeps: { exclude: ['@electric-sql/pglite'] } }),
      resolveId(id) {
        if (id === 'virtual:demo-routes' || id === 'virtual:demo-pgdata') return `\0${id}`
        // Nuxt forbids importing server routes from the app; here that is the point.
        if (id.startsWith('demo-route:')) return join(apiDir, id.slice('demo-route:'.length))
        // Only gunzips GEDCOM uploads, which runtime/backend/index.ts has already done.
        if (id === 'node:zlib') return resolve('runtime/backend/zlib.ts')
      },
      load(id) {
        if (id === '\0virtual:demo-routes') {
          const files = readdirSync(apiDir, { recursive: true, encoding: 'utf8' })
            .map(file => file.replaceAll('\\', '/'))
            .filter(file => file.endsWith('.ts') && !LEFT_OUT_ROUTES.has(file))
          const routes = sortRoutes(files.map(file => ({ ...toRoute(file), file })))
          return [
            ...routes.map((route, i) => `import handler${i} from ${JSON.stringify(`demo-route:${route.file}`)}`),
            `export default [${routes.map(({ method, path }, i) => `{ method: '${method}', path: '${path}', handler: handler${i} }`).join(',\n')}]`
          ].join('\n')
        }
        if (id === '\0virtual:demo-pgdata') {
          // GitHub Pages gzips .wasm but not PGlite's 6 MB .data file, so it is published gzipped.
          if (this.environment?.mode === 'dev') return 'export default null'
          const dist = dirname(createRequire(import.meta.url).resolve('@electric-sql/pglite'))
          const asset = this.emitFile({ type: 'asset', name: 'pglite.data.gz', source: gzipSync(readFileSync(join(dist, 'pglite.data')), { level: 9 }) })
          return `export default import.meta.ROLLUP_FILE_URL_${asset}`
        }
      },
      transform(code, id) {
        const file = id.split('?')[0]!
        const isRoute = file.startsWith(`${apiDir}/`)
        if (!isRoute && file !== httpUtils) return
        return {
          code: [
            `import { ${NITRO_IMPORTS.join(', ')} } from ${JSON.stringify(resolve('runtime/backend/nitro.ts'))};`,
            `import { appError, isErrorCode } from ${JSON.stringify(join(rootDir, 'server/utils/errors.ts'))};`,
            isRoute ? `import { readValidated, requireIdParam } from ${JSON.stringify(httpUtils)};` : '',
            code
          ].join(' '),
          map: null
        }
      }
    }, { server: false })
  }
})
