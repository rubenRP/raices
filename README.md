# Raíces

A private, single-user web app to build and explore a family tree: people, families, events,
occupations, sources and citations, certificates and photos, and the research still to do.

The UI is in Spanish. Code and docs are in English.

## Features

- **People** with Spanish double surnames, spelling variants and nicknames.
- **Families** with any number of partners per person, and children linked as biological,
  adopted, foster or step.
- **Events** (birth, baptism, marriage, death, burial, occupation, residence, census…) with
  places and participants: godparents, witnesses, officiants.
- **Place search** while typing: Spanish villages, municipalities, churches and cemeteries from
  CartoCiudad (IGN), and places abroad from Photon (OpenStreetMap). One click saves the place
  with its municipality, province and coordinates, reusing it if it already exists.
- **Fuzzy dates** as old records give them: «hacia 1750», «antes de 1730», «entre 1715 y 1720».
- **Sources and citations**: which parish book, civil registry entry or census supports each fact,
  where in it (folio, page) and its transcription. Archives (repositories) with contact details.
- **Documents and photos** in a private Vercel Blob store, linked to people, events and sources. Files are stored under their SHA-256 (so the same file is never stored twice) and download with a name built from their date and title.
- **Research tasks**: certificates to request, archives to visit, books to check.
- **Completeness** on the home page: what each person still lacks (birth, parents, death,
  occupation, a source…), the home person and their ancestors first, with a percentage for the
  whole tree. Gaps that are unknown or not worth researching can be skipped and brought back.
- **Living people** are flagged with the «Vive» switch. Today the flag only shows «Vive» in
  place of the death date and stops completeness asking for their death, or for the occupation
  of a living child under 16. People are presumed dead unless flagged. The switch also promises
  to treat the living «with more care»: that is a stated intent, not yet behaviour. Their data
  is served and exported like anyone else's, which is fine while the app has a single user.
  Anything that shares data beyond that user (a GEDCOM export, a public or shared view) must
  hide or redact flagged people.
- **Charts**: interactive hourglass tree, pedigree, fan chart, and a timeline with a map.
- **Backup**: one-click JSON export of all data.

## Stack

| Layer | Technology |
|-------|------------|
| App | Nuxt 4 (client-side SPA + Nitro API), Vue 3, Nuxt UI 4, Tailwind 4 |
| Auth | Clerk (email code), plus an email allowlist checked on every API call |
| Data | Postgres on Neon via Drizzle ORM; embedded PGlite for local development and tests |
| Files | Vercel Blob, private store, direct browser uploads |
| Charts | Custom SVG layouts, d3-zoom, Leaflet with OpenStreetMap tiles |
| Places | CartoCiudad geocoder (Spain) and Photon (rest of the world), no API keys |
| Hosting | Vercel |

## Local development

Requires Node 24.15+ or 26 (see `.nvmrc`).

```bash
npm install
cp .env.example .env
# Optional: skip the login while developing
echo "NUXT_DEV_AUTH_BYPASS=true" >> .env
echo "NUXT_PUBLIC_DEV_AUTH_BYPASS=true" >> .env
npm run dev
```

Without `DATABASE_URL` the app uses an embedded PGlite database in `.data/pglite`, migrated on
first use. Without `BLOB_STORE_ID` or `BLOB_READ_WRITE_TOKEN`, uploads go to `.data/uploads`. Without Clerk keys, Clerk
runs in keyless mode with a temporary development instance.

## Commands

```bash
npm run dev          # development server
npm run build        # production build
npm run lint         # ESLint
npm run typecheck    # vue-tsc
npm test             # Vitest: pure logic and services against in-memory PGlite
npm run db:generate  # write a migration after changing server/db/schema.ts
npm run db:migrate   # apply migrations (to DATABASE_URL, or to local PGlite)
```

## Deployment

See [docs/deployment.md](docs/deployment.md).
