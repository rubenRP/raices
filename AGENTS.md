# Raíces — agent guide

Private, single-user genealogy app. **UI copy is Spanish**; code, comments, commits and docs are
English. Read [README.md](README.md) first.

## Layout

```
app/                    # Nuxt client (SPA, ssr: false)
  pages/                # Screens (Spanish routes: /personas, /arbol, /fuentes…)
  components/           # By domain: person/, event/, family/, source/, media/, task/, place/, tree/, timeline/
  composables/          # useApi/useApiData, usePersons/useGraph, useUpload, useConfirm…
  middleware/           # Client route guard (redirect to /login)
server/
  api/                  # Thin Nitro routes: validate, call a service, return
  services/             # Domain logic; takes `db` explicitly, no auto-imports (testable on PGlite)
  db/schema.ts          # Drizzle schema — source of truth for the model
  middleware/           # 01.clerk (session), 02.access (email allowlist on /api)
  utils/                # db (Neon/PGlite), storage (Blob/local), http helpers, env
shared/                 # Code used by both sides; no Vue/Nuxt imports
  constants/domain.ts   # Enums + Spanish labels
  utils/                # dates (fuzzy dates), names, format, schemas (Zod), access, tree/ (chart layouts)
  types/api.ts          # API response shapes
drizzle/                # Generated SQL migrations
```

## Rules

- **Auth**: every `/api` route is protected by `server/middleware/02.access.ts` (Clerk session +
  `NUXT_ALLOWED_EMAILS`, fails closed). The Clerk instance is shared with other apps, so never
  relax the allowlist. Pages are client-only; never put data in pages without going through `/api`.
- **Schema changes**: edit `server/db/schema.ts`, run `npm run db:generate`, commit the migration.
  Vercel runs `npm run db:migrate` before each build.
- **Validation**: request bodies use the Zod schemas in `shared/utils/schemas.ts`. PATCH schemas
  are built with `patchOf()` so absent fields never reset to defaults.
- **Dates**: store `FuzzyDate` JSON plus its `dateSort` (`fuzzyDateSortKey`). Parse and format
  only through `shared/utils/dates.ts`.
- **Services** (`server/services/*`) take `db: Db` and import `createError` from `h3` explicitly;
  routes do `useDb()` and pass it in.
- **Files**: private Blob store. Serve only through `GET /api/media/:id/file` (session-checked,
  sandboxed CSP). Never expose Blob URLs.
- **UI**: Nuxt UI components; page frame `AppPage`; mutations show errors with `useNotify()` and
  call `invalidateTree()` when people, families or events change.
- ESLint: no trailing commas, 1tbs braces.

## Checks

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

Use Node 26 locally (`.nvmrc`).
