<p align="center">
  <img src="public/logo.svg" alt="" width="96" height="96">
</p>

<h1 align="center">Raíces</h1>

Raíces (Spanish for "roots") is a self-hosted web app to build and research your family tree:
people, families, events and occupations, the sources and citations behind each fact,
certificates and photos, and the research still to do.

It is made for one person working on their own family history. The interface is in Spanish
and English, and it is especially at home with Spanish records: double surnames, parish
registers, and a place search that knows every Spanish village, church and cemetery.

**[Try the demo](https://rubenrp.github.io/raices/demo/?lang=en)** with a fictional family: the whole app, running in your
browser, with nothing to sign up for.

[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-9b2c1f)](LICENSE)

![The Raíces home page: counts of people, facts and sources, the root person with four generations
of ancestors, and the surnames in the tree.](site/assets/shots/en/home.webp)

## Status

Raíces is young. It holds its author's tree every day, and you can run your own copy, but:

- It is **single-user**: one tree, and whoever signs in sees and edits all of it. There are no
  roles. Other people can only look, at what you [share by link](#features).
- It runs with **Docker** on your own server, database and files included, or on **Vercel**, with
  Postgres on Neon and files in Vercel Blob. Either way, you sign in with a password, or through
  Clerk if you prefer. The author's copy runs on Vercel with Clerk; Docker and the password are
  newer.

## Features

- **People** with Spanish double surnames, spelling variants and nicknames.
- **Families** with any number of partners per person, and children linked as biological,
  adopted, foster or step. Siblings can be linked before their parents are known.
- **Events** (birth, baptism, marriage, death, burial, occupation, residence, census…) with
  places and participants: godparents, witnesses, officiants.
- **Fuzzy dates** as old records give them, typed in either language: «hacia 1750», «antes de
  1730», «entre 1715 y 1720», "about 1750", "before 1730", "between 1715 and 1720".
- **Place search** while typing: Spanish villages, municipalities, churches and cemeteries from
  CartoCiudad (IGN), and places abroad from Photon (OpenStreetMap). One click saves the place
  with its municipality, province and coordinates, or reuses it if it already exists. A
  **default country** (Spain while the interface is in Spanish, none in English, until you set
  one) fills in places that name no country.
- **Sources and citations**: which parish book, civil registry entry or census supports each
  fact, where in it (folio, page) and its transcription. Archives (repositories) with contact
  details.
- **Documents and photos** in private storage, linked to people, events and sources. Files are
  stored under their SHA-256, so the same file is never stored twice, and download with a name
  built from their date and title. In a photo of several people, a square can mark who is who; a
  profile photo is only ever one you choose, and it shows just that person's square.
- **Search** (⌘K) in everything at once: people under any of their recorded names, places,
  sources, and the text of citations and transcriptions, shown where the match is. Accents never
  matter: «nunez» finds «Núñez», there and in every other search box.
- **Research tasks**: certificates to request, archives to visit, books to check.
- **Completeness** on the home page: what each person still lacks (birth, parents, death,
  occupation, a source…), the root person and their ancestors first, with a percentage for the
  whole tree. Gaps that are unknown or not worth researching can be skipped and brought back.
- **Facts that don't add up**: a baptism before the birth, a mother of eight, a godfather who had
  died, a child born long after the father's death… The home page and each person's page point
  them out, with a link to the event to correct. Vague dates get the benefit of the doubt: there
  is a warning only when no date they allow would fit. A warning that is right after all can be
  dismissed, and brought back.
- **Charts**: interactive tree (around one person, or everyone at once), pedigree, fan chart, and
  a timeline with a map. The interactive tree can pick out relatives by degree or by kind:
  siblings, great-uncles, second cousins, in-laws…
- **Share links**: show the interactive tree around a person, or one person's page, to someone
  without an account. The link is read-only, follows your later edits, and stops working when you
  withdraw it. Living people, photos and documents, and notes are left out unless you include
  them.
- **GEDCOM** import and export (5.5.1, UTF-8), to move a tree to or from Gramps, MyHeritage,
  FamilySearch, Ancestry, Geneanet… The import shows what it would add before saving anything,
  adds everything as new records (it does not merge people), reuses places already saved, and
  reads ANSEL, ANSI and UTF-8 files. Dates, ages, causes and associations it cannot place go
  into notes, and what it cannot keep is listed as a warning. GEDCOM files carry only file
  names, so photos and documents are linked only when the same file is already stored in
  Raíces. GEDCOM cannot hold everything Raíces keeps (source kinds, family kinds other than
  marriage, step-children, parishes, closed tasks, who is who in a photo), so it is not a
  backup.
- **Backup**: one-click JSON export of all data, except the share links.
- **Spanish and English**: each browser follows its own language until you pick one in
  Settings. Text the server writes (error messages, GEDCOM notes, file names) follows the
  language of the request.

<table>
  <tr>
    <td width="50%"><img src="site/assets/shots/en/person.webp" alt="A person's page: birth, baptism with the godfather, occupation, two marriages with a witness, and death, each with its place, plus parents and occupations."></td>
    <td width="50%"><img src="site/assets/shots/en/tree.webp" alt="Interactive tree centred on one person, with parents above, two wives beside him, and children and grandchildren below."></td>
  </tr>
  <tr>
    <td>A person, with each fact's place, participants and sources</td>
    <td>The interactive tree</td>
  </tr>
  <tr>
    <td><img src="site/assets/shots/en/fan.webp" alt="Fan chart of five generations of ancestors, coloured by sex, with the ancestors still to find drawn as dashed outlines."></td>
    <td><img src="site/assets/shots/en/timeline.webp" alt="Timeline of ancestors by century, beside a map with circles sized by the number of events in each place."></td>
  </tr>
  <tr>
    <td>Fan chart, with the ancestors still to find</td>
    <td>Timeline and map</td>
  </tr>
</table>

The screenshots show the fictional family in [examples/](#try-it-with-an-example).

## Privacy

A family tree holds other people's data, much of it about people still alive. Raíces is built
to keep it private:

- **Access**: every API call needs a session, opened with the server's password or through Clerk.
  With Clerk, the email also has to be on the server's allowlist (`NUXT_ALLOWED_EMAILS`), so an
  instance shared with other apps is safe to use. Without a password or an allowlist, nobody gets
  in. The one exception is what you share by link.
- **Share links**: nothing is shared until you create a link. Whoever has it can open it and pass
  it on, so treat it like the data it shows. It gives access to the people drawn in that tree, or
  to that person's page, and to nothing else. Settings lists every link, to withdraw one or all
  of them.
- **Files**: photos and documents live in a private Blob store, or in a folder of your server, and
  are served only through the app, after the same session check or through a share link that
  includes them, never from public URLs.
- **Living people** are flagged with the «Vive» ("Living") switch, which shows in place of the
  death date and stops completeness asking for their death, or for the occupation of a living
  child under 16. People are presumed dead unless flagged. The GEDCOM export writes living
  people as «Privado» / "Private" (only their sex and their place in the tree) unless asked to
  include them, and either way marks them `RESN privacy`, which reads back as the flag. The
  import also flags anyone born in the last hundred years with no death or burial on record.
  Share links hide the living in the same way, together with the events, files and citations about
  them, and count as living both the flagged and anyone born in the last hundred years with no
  death or burial on record. Someone alive with neither the flag nor a birth date is shown, and so
  is what a description or a transcription says about them, so open a link before you send it.
  Inside the app and in the JSON backup, the living are served like anyone else, which is fine
  while the app has a single user.
- **Third parties**: only the text typed in the place search is sent to CartoCiudad and
  Photon. Map tiles come from OpenStreetMap. Fonts are bundled with the app.

To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Try it with an example

The [demo](https://rubenrp.github.io/raices/demo/?lang=en) opens with the family below already in it. It runs in the browser on an
in-memory database, so you can change anything, and reloading starts over. Only uploading files
is left out.

[examples/varela-family.ged](examples/varela-family.ged) is a fictional family from Lalín
(Pontevedra): seven generations from 1785 to today, with a branch that emigrates to Buenos
Aires. Import it in your own copy from **Settings → Import GEDCOM** to see the charts, fuzzy dates, a godfather
and a witness, parish and civil records with a transcription, a foster child, a second
marriage, research tasks and a living person.

## Self-hosting

There are two ways. In both you sign in with a password of your own, or, if you would rather have
codes by email, through a [Clerk](https://clerk.com) application.

### Docker

On a server of your own, with the database and the files on it:

```bash
git clone https://github.com/rubenRP/raices.git && cd raices
cp .env.example .env   # set your password, a secret and a database password
docker compose up -d --build
```

Then open <http://localhost:3000>. [docs/docker.md](docs/docker.md) explains the settings, how to
put it on your domain with HTTPS, updates and backups.

### Vercel

You also need accounts on [Vercel](https://vercel.com) and [Neon](https://neon.tech) (Postgres).

1. Fork this repository and import it as a Vercel project.
2. Add a Neon database and a **private** Vercel Blob store to the project.
3. Set `NUXT_PASSWORD` and `NUXT_SESSION_SECRET`, or the Clerk keys and `NUXT_ALLOWED_EMAILS`.
4. Deploy. Migrations run before every build.

[docs/deployment.md](docs/deployment.md) walks through each step and lists every environment
variable.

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
first use. Without `BLOB_STORE_ID` or `BLOB_READ_WRITE_TOKEN`, uploads go to `.data/uploads`.
To try the sign-in, leave the bypass out and set `NUXT_PASSWORD` and `NUXT_SESSION_SECRET`, or the
keys of a Clerk development instance.

Do not point a local `.env` at your production database unless you mean to change it.

```bash
npm run dev          # development server
npm run build        # production build
npm run build:demo   # static demo, in .output/demo/public (see modules/demo)
npm run lint         # ESLint
npm run typecheck    # vue-tsc
npm test             # Vitest: pure logic, services against in-memory PGlite, translation catalogs
npm run db:generate  # write a migration after changing server/db/schema.ts
npm run db:migrate   # apply migrations (to DATABASE_URL, or to local PGlite)
```

## Stack

| Layer | Technology |
|-------|------------|
| App | Nuxt 4 (client-side SPA + Nitro API), Vue 3, Nuxt UI 4, Tailwind 4, @nuxtjs/i18n |
| Auth | A password and a sealed session cookie, or Clerk (email code) plus an email allowlist; checked on every API call |
| Data | Postgres, on Neon or your own, via Drizzle ORM; embedded PGlite for local development and tests |
| Files | Vercel Blob (private store, direct browser uploads), or a folder of the server |
| Charts | Custom SVG layouts, d3-zoom, Leaflet with OpenStreetMap tiles |
| Places | CartoCiudad geocoder (Spain) and Photon (rest of the world), no API keys |
| Hosting | Docker or Vercel |

## Contributing

Issues and pull requests are welcome. [AGENTS.md](AGENTS.md) describes the layout and the
rules the code follows (written for coding agents, it serves people just as well). Code,
comments, commits and docs are in English; every interface string goes in both the Spanish and
the English catalogs. Before sending a change, run:

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

## License

Copyright © 2026 Rubén Rodríguez.

Raíces is free software under the [GNU Affero General Public License v3.0](LICENSE). You can
use, study, change and share it. If you run a modified version for other people over a
network, you must offer them its source code under the same license.

The logo and the icons are adapted from a font under the LaTeX Project Public License: see
[docs/logo.md](docs/logo.md).
