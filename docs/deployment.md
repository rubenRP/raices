# Deployment on Vercel

To run Raíces on a server of your own instead, see [docker.md](docker.md).

On Vercel, Raíces runs with Postgres on Neon, files in a private Vercel Blob store and sign-in with
a password or through Clerk. Everything specific to your copy (database, storage, keys, who may sign in, the
domain) lives in environment variables, so you deploy the repository as it is.

## 1. Vercel project

1. Fork the repository on GitHub. In Vercel, **Add New → Project** and import your fork. The
   Nuxt preset is detected automatically. `vercel.json` sets the build command to
   `npm run db:migrate && npm run build`, so migrations run before every deploy, and installs
   with `npm ci` from the lockfile.
2. Node version comes from `engines` in `package.json` (24.15+).

## 2. Database (Neon)

Either:

- **Vercel Marketplace**: project → **Storage → Create Database → Neon**, in a region near you.
  The integration sets `DATABASE_URL` for you; or
- **Neon console**: create a project, copy the *pooled* connection string and add it as
  `DATABASE_URL` in the Vercel project.

The first deploy creates the tables.

Every build runs the migrations against `DATABASE_URL`, preview builds included. Give the
**Production** environment your real database and either leave Preview without one or point it
at a separate Neon branch. Otherwise a preview build of a pull request changes your production
data. If your repository is public, keep **Settings → Security → Git Fork Protection** on, so
pull requests from forks need your approval before Vercel builds them.

## 3. File storage (Vercel Blob)

Project → **Storage → Create → Blob**, choose **Private** access, and connect it to the project.
Newer stores set only `BLOB_STORE_ID` and authenticate with the function's OIDC token (keep
**Settings → Security → Secure backend access with OIDC federation** on); older ones set
`BLOB_READ_WRITE_TOKEN`. Either works. Files are uploaded straight from the browser (so scans
larger than the 4.5 MB function limit work) and are only served through the app, after the session
check or through a share link that includes them.

## 4. Sign-in

There are two ways, and the publishable key of Clerk decides: when it is set, Clerk is used and
the password is not.

### With a password

Add these to Vercel:

- `NUXT_PASSWORD`: the password you will sign in with, 12 characters or more.
- `NUXT_SESSION_SECRET`: seals the sessions, 32 characters or more. Make it with
  `openssl rand -hex 32`.

**Without both, nobody can use the app.** Changing either one and deploying again closes every
session. Otherwise a session lasts 30 days.

### With Clerk

Clerk sends you a code by email to sign in.

1. In the [Clerk dashboard](https://dashboard.clerk.com), create an application. Under **User &
   authentication → Email**, choose **Email verification code** both to verify at sign-up and
   to sign in, and turn passwords off. Then create its production instance for your domain.
   You can also reuse the production instance of another app of yours. Copy the keys from
   **API Keys** and add them to Vercel:
   - `NUXT_PUBLIC_CLERK_PUBLISHABLE_KEY` = `pk_live_…`
   - `NUXT_CLERK_SECRET_KEY` = `sk_live_…`
2. Add `NUXT_ALLOWED_EMAILS` with your email (comma-separated if you add more). **If it is empty
   nobody can use the app.** Anyone with an account on the Clerk instance can sign in, so the
   allowlist is what keeps everyone else out of your tree, above all on an instance shared with
   other apps.
3. A Clerk production instance belongs to one domain and its subdomains, so Raíces must be
   served from there (for example `raices.example.com` for an instance of `example.com`). If
   Clerk rejects the origin, check **Domains** in the Clerk dashboard.

## 5. Domain

Project → **Settings → Domains → Add** your domain, and create the DNS record Vercel shows at
your DNS provider.

## 6. Check

Open your domain, sign in, and add yourself as the first person. Then, on
your page, use «Definir como persona raíz» ("Set as root person"), and pick the default country
for your places in Settings.

## Environment variables

| Variable | Where it comes from | Required |
|----------|--------------------|----------|
| `DATABASE_URL` | Neon (integration or manual) | yes |
| `BLOB_STORE_ID` or `BLOB_READ_WRITE_TOKEN` | Vercel Blob (private store) | yes, one of them |
| `NUXT_PASSWORD` | You choose it | to sign in with a password |
| `NUXT_SESSION_SECRET` | `openssl rand -hex 32` | to sign in with a password |
| `NUXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk production instance | to sign in with Clerk |
| `NUXT_CLERK_SECRET_KEY` | Clerk production instance | to sign in with Clerk |
| `NUXT_ALLOWED_EMAILS` | Your email(s) | to sign in with Clerk |

## Backups

**Settings → Download backup (JSON)** exports every table but the share links. Neon also keeps point-in-time
history (the window depends on the plan). Files stay in the Blob store.
