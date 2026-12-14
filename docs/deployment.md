# Deployment

Raíces runs on Vercel at `raices.rubenr.dev`, with Postgres on Neon, files in a private Vercel
Blob store and sign-in through the Clerk production instance shared with Monstera
(`clerk.rubenr.dev`).

## 1. Vercel project

1. In Vercel, **Add New → Project** and import the `raices` GitHub repository. The Nuxt preset is
   detected automatically. `vercel.json` sets the build command to
   `npm run db:migrate && npm run build`, so migrations run before every deploy, and installs
   with `npm ci` from the lockfile.
2. Node version comes from `engines` in `package.json` (24.15+).

## 2. Database (Neon)

Either:

- **Vercel Marketplace**: project → **Storage → Create Database → Neon**, region in the EU
  (Frankfurt). The integration sets `DATABASE_URL` for you; or
- **Neon console**: create a project in an EU region, copy the *pooled* connection string and add
  it as `DATABASE_URL` in the Vercel project (Production and Preview).

The first deploy creates the tables.

## 3. File storage (Vercel Blob)

Project → **Storage → Create → Blob**, choose **Private** access, and connect it to the project.
Newer stores set only `BLOB_STORE_ID` and authenticate with the function's OIDC token (keep
**Settings → Security → Secure backend access with OIDC federation** on); older ones set
`BLOB_READ_WRITE_TOKEN`. Either works. Files are uploaded straight from the browser (so scans larger
than the 4.5 MB function limit work) and are only served through `/api/media/:id/file` after the
session check.

## 4. Sign-in (Clerk)

1. In the Clerk dashboard, open the production instance used by Monstera and copy its keys
   (**API Keys**). Add to Vercel:
   - `NUXT_PUBLIC_CLERK_PUBLISHABLE_KEY` = `pk_live_…`
   - `NUXT_CLERK_SECRET_KEY` = `sk_live_…`
2. Add `NUXT_ALLOWED_EMAILS` with your email (comma-separated if you ever add more). **If it is
   empty nobody can use the app**: the Clerk instance is shared with Monstera, whose users could
   otherwise sign in.
3. The production instance belongs to `rubenr.dev`, so a subdomain such as `raices.rubenr.dev`
   can use it and shares the session with other `*.rubenr.dev` apps. If Clerk rejects the origin,
   check **Domains** in the Clerk dashboard and add the subdomain where it asks for allowed
   origins.

## 5. Domain

Project → **Settings → Domains → Add** `raices.rubenr.dev`, and create the CNAME record Vercel
shows at your DNS provider.

## 6. Check

Open `https://raices.rubenr.dev`, sign in with the email code, and add yourself as the first
person. Then, in your page, use «Definir como persona raíz».

## Environment variables

| Variable | Where it comes from | Required |
|----------|--------------------|----------|
| `DATABASE_URL` | Neon (integration or manual) | yes |
| `BLOB_STORE_ID` or `BLOB_READ_WRITE_TOKEN` | Vercel Blob (private store) | yes, one of them |
| `NUXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk production instance | yes |
| `NUXT_CLERK_SECRET_KEY` | Clerk production instance | yes |
| `NUXT_ALLOWED_EMAILS` | Your email(s) | yes |

## Backups

**Ajustes → Descargar copia (JSON)** exports every table. Neon also keeps point-in-time history
(the window depends on the plan). Files stay in the Blob store.
