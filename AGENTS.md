# Raíces — agent guide

Self-hosted, single-user genealogy app (AGPL-3.0). **UI copy is Spanish and English** (see i18n
below); code, comments, commits and docs are English. Read [README.md](README.md) first.

## Layout

```
app/                    # Nuxt client (SPA, ssr: false)
  pages/                # Screens (English routes: /people, /tree, /sources…; old Spanish ones redirect)
  components/           # By domain: person/, event/, family/, source/, media/, task/, place/, tree/, timeline/, share/
  composables/          # useApi/useApiData, usePersons/useGraph, useUpload, useConfirm…
  middleware/           # Client route guard (redirect to /login)
server/
  api/                  # Thin Nitro routes: validate, call a service, return
  services/             # Domain logic; takes `db` explicitly, no auto-imports (testable on PGlite)
  db/schema.ts          # Drizzle schema — source of truth for the model
  middleware/           # 01.clerk (its session, if used), 02.access (who gets through on /api)
  utils/                # db (Neon/PGlite), storage (Blob/local), http helpers, env
shared/                 # Code used by both sides; no Vue/Nuxt imports
  constants/domain.ts   # Enums (their labels live in i18n/locales/<lang>/enums.ts)
  utils/                # dates (fuzzy dates), names, format, schemas (Zod), access, tree/ (chart layouts)
  types/api.ts          # API response shapes
drizzle/                # Generated SQL migrations
Dockerfile, compose.yaml # The app on a server of your own, with its Postgres (docs/docker.md)
examples/               # varela-family.ged, a fictional tree for trying the app (the demo and a GEDCOM test import it)
modules/clerk.ts        # Adds @clerk/nuxt, whose plugin only runs in copies that sign in with Clerk
modules/demo/           # Public demo: the app as a static site, with server/ running in the browser. Off in normal builds
site/                   # Static landing page, English and es/; published to GitHub Pages by .github/workflows/pages.yml
i18n/locales/{es,en}/   # Message catalogs, one file per area; en files `satisfies typeof es`
```

## Rules

- **Auth**: every `/api` route is protected by `server/middleware/02.access.ts`, which fails closed.
  People sign in with Clerk (session + `NUXT_ALLOWED_EMAILS`) if its publishable key is set, else
  with `NUXT_PASSWORD` (sealed cookie, `server/utils/session.ts`). It is decided when the app starts,
  not when it is built: ask `signInMode()` on the server and `useSignInMode()` in the app, and use
  Clerk's composables and components only when they say `clerk`. A Clerk instance can be shared with
  other apps, so never relax the allowlist. Pages are client-only; never put data in pages without going through `/api`.
- **Share links** (`/share/:token`): the one exception to the session, for `GET /api/shared/:token`
  and its files (`isPublicApiRequest()` in `shared/utils/access.ts`). `server/services/shares.ts`
  decides what gets out: a field added to a person, an event, a citation or a file reaches these
  pages only if it should, so check there and in its test. Components shown on them take
  `readonly` (no edits, no links to other pages) and build file URLs with `useMediaUrl()`.
- **Schema changes**: edit `server/db/schema.ts`, run `npm run db:generate`, commit the migration.
  Vercel runs `npm run db:migrate` before each build.
- **Hosting**: everything has to work both on Vercel (Neon over HTTP, Blob store, nothing kept between
  requests) and on a server of your own (any Postgres through `pg`, files in `NUXT_UPLOADS_DIR`).
  `useDb()` picks the driver from `DATABASE_URL`, and `storageMode()` where files go: never use a
  driver or `@vercel/blob` directly elsewhere. Off Vercel, the app runs the migrations when it starts.
- **Validation**: request bodies use the Zod schemas in `shared/utils/schemas.ts`. PATCH schemas
  are built with `patchOf()` so absent fields never reset to defaults.
- **Dates**: store `FuzzyDate` JSON plus its `dateSort` (`fuzzyDateSortKey`). Parse and format
  only through `shared/utils/dates.ts`.
- **Services** (`server/services/*`) take `db: Db` and import `createError` from `h3` explicitly;
  routes do `useDb()` and pass it in. Writes that only make sense together go in one
  `db.transaction()`, using its `tx` for every query inside: with `db`, PGlite waits forever.
- **Files**: private Blob store. Serve only with `sendMediaFile()` (sandboxed CSP), from
  `GET /api/media/:id/file` (session-checked) or a share link. Never expose Blob URLs.
- **UI**: Nuxt UI components; page frame `AppPage`; mutations show errors with `useNotify()` and
  call `invalidateTree()` when people, families or events change.
  A screen with nothing in it yet uses `AppEmpty`; errors and searches without matches, `UEmpty`
  with an icon.
- **Search**: every search box filters with `shared/utils/search.ts` (`matchesText()`,
  `matchesPerson()`): all the words, in any order, accents aside. The palette (`AppSearch`) finds
  people in the client and the rest with `GET /api/search`, whose SQL has to match the same way.
- **i18n** (@nuxtjs/i18n, no URL prefix; the language is a cookie, switching reloads the app):
  - Every UI string goes in both catalogs, `es` first. `i18n/locales/catalogs.test.ts` checks
    the two match, that every message compiles and that every literal key used in `app/` exists.
  - vue-i18n syntax: `{name}` placeholders, `a | b` plurals, and `{'@'}` for a literal `@`.
  - Enum labels: `enumLabel()` / `enumItems()` from `shared/utils/labels.ts`, never a map of
    labels in a component.
  - Shared helpers that produce text (`formatFuzzyDate`, `displayName`, `lifeSpan`…) take a
    `locale`; on the client it defaults to the display language. Server code always passes
    `requestLocale(event)` explicitly.
  - Server errors: `throw appError(status, code, params)` with a code from
    `i18n/locales/en/errors.ts`; the client words it with `useErrorMessage()` / `useNotify()`.
    Zod messages are error codes too.
  - Places with a blank country stand for the default country (`resolveDefaultCountry`).
- **Landing page** (`site/`): plain HTML and CSS, no build. Keep `index.html` and `es/index.html`
  in step. Its screenshots are of the example family, light mode, 1440×900 at 2×, saved as WebP
  2000 px wide. The README shows the English ones, so keep their paths.
  `pages.yml` adds the Umami script when it publishes, if the repository variable
  `UMAMI_WEBSITE_ID` is set (`UMAMI_SCRIPT_URL` for a self-hosted Umami). Only the landing page has
  analytics: never add them to the app.
- **Demo** (`modules/demo/`, `npm run build:demo`): published at `/raices/demo/` beside the landing
  page. It bundles the routes of `server/api` and their services for the browser, on in-memory
  PGlite with the example family, and has no sign-in.
  - A new API route works there by itself, unless it uses a Nitro or h3 helper the demo lacks: add
    the helper to `runtime/backend/nitro.ts` and to `NITRO_IMPORTS`. Routes that need Node, the
    file store or the session go in `LEFT_OUT_ROUTES`.
  - It is served under a subpath: build URLs of files in `public/` from `app.baseURL` when a
    script, not a template, names them.
- ESLint: no trailing commas, 1tbs braces.

## Checks

```bash
npm run lint && npm run typecheck && npm test && npm run build && npm run build:demo
```

Use Node 26 locally (`.nvmrc`).
