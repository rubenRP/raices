# Raíces

A private, single-user web app to build and explore a family tree: people, families, events,
occupations, sources and citations, certificates and photos, and the research still to do.

The UI is in Spanish and English: each browser follows its own language until you pick one in
Settings. Code and docs are in English.

## Features

- **People** with Spanish double surnames, spelling variants and nicknames.
- **Families** with any number of partners per person, and children linked as biological,
  adopted, foster or step.
- **Events** (birth, baptism, marriage, death, burial, occupation, residence, census…) with
  places and participants: godparents, witnesses, officiants.
- **Place search** while typing: Spanish villages, municipalities, churches and cemeteries from
  CartoCiudad (IGN), and places abroad from Photon (OpenStreetMap). One click saves the place
  with its municipality, province and coordinates, reusing it if it already exists.
- **Fuzzy dates** as old records give them, typed in either language: «hacia 1750», «antes de
  1730», «entre 1715 y 1720», "about 1750", "before 1730", "between 1715 and 1720".
- **Default country** for places that name none (Spain while the UI is in Spanish, none in
  English, until you set one in Settings). Lists leave it out and the GEDCOM import fills it in.
- **Sources and citations**: which parish book, civil registry entry or census supports each fact,
  where in it (folio, page) and its transcription. Archives (repositories) with contact details.
- **Documents and photos** in a private Vercel Blob store, linked to people, events and sources. Files are stored under their SHA-256 (so the same file is never stored twice) and download with a name built from their date and title.
- **Research tasks**: certificates to request, archives to visit, books to check.
- **Completeness** on the home page: what each person still lacks (birth, parents, death,
  occupation, a source…), the home person and their ancestors first, with a percentage for the
  whole tree. Gaps that are unknown or not worth researching can be skipped and brought back.
- **Living people** are flagged with the «Vive» ("Living") switch. In the app the flag shows «Vive» in
  place of the death date and stops completeness asking for their death, or for the occupation
  of a living child under 16. People are presumed dead unless flagged. The switch promises to
  treat the living «with more care»; so far that means the GEDCOM export hides them by default.
  Inside the app, and in the JSON backup, their data is served like anyone else's, which is
  fine while the app has a single user. Anything else that shares data beyond that user (a
  public or shared view) must hide or redact flagged people too.
- **GEDCOM** import and export (5.5.1, UTF-8), to move the tree to or from Gramps, MyHeritage,
  FamilySearch, Ancestry, Geneanet… The export writes living people as «Privado» / "Private" (only their
  sex and their place in the tree) unless asked to include them; either way they carry
  `RESN privacy`, which reads back as the «Vive» flag (the import also flags anyone born in
  the last hundred years with no death or burial on record). The import shows what it would add
  before saving anything, adds everything as new records (it does not merge people), reuses
  places already saved, and reads ANSEL, ANSI and UTF-8 files. Dates, ages, causes and
  associations it cannot place go into notes, and what it cannot keep is listed as a warning.
  GEDCOM files carry only file names, so photos and documents are linked only when the same
  file is already stored in Raíces. GEDCOM cannot hold everything Raíces keeps (source kinds,
  family kinds other than marriage, step-children, parishes, closed tasks), so it is not a
  backup.
- **Charts**: interactive hourglass tree, pedigree, fan chart, and a timeline with a map.
- **Backup**: one-click JSON export of all data.
- **Two languages**: Spanish and English. Text the server writes (error messages, GEDCOM notes,
  file names) follows the language of the request.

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
npm test             # Vitest: pure logic, services against in-memory PGlite, translation catalogs
npm run db:generate  # write a migration after changing server/db/schema.ts
npm run db:migrate   # apply migrations (to DATABASE_URL, or to local PGlite)
```

## Deployment

See [docs/deployment.md](docs/deployment.md).
