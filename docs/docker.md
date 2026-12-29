# Docker

Raíces on a server of your own: the app and its Postgres in containers, with the photos and
documents in a volume. It needs no account anywhere. To run it on Vercel instead, see
[deployment.md](deployment.md).

You need Docker with Compose, and about 2 GB of free memory to build the image.

## 1. Get the code

```bash
git clone https://github.com/rubenRP/raices.git
cd raices
cp .env.example .env
```

## 2. Settings

Fill these in `.env`. Compose does not read the other variables of the file.

| Variable | Value |
|----------|-------|
| `NUXT_PASSWORD` | The password you will sign in with, 12 characters or more. Put it in single quotes if it has spaces or symbols |
| `NUXT_SESSION_SECRET` | Seals the sessions: 32 characters or more, made with `openssl rand -hex 32` |
| `POSTGRES_PASSWORD` | A password for the database, made with `openssl rand -hex 24`. It goes inside a URL, so use only letters and digits |
| `RAICES_LISTEN` | Optional. Address and port to listen on; `127.0.0.1:3000` if you leave it out |

To sign in with a code by email instead of a password, see [Sign-in with Clerk](#sign-in-with-clerk).

You can change `NUXT_PASSWORD` whenever you like: run `docker compose up -d` afterwards, and every
session is closed, on all your devices. Otherwise a session lasts 30 days. Changing
`POSTGRES_PASSWORD` here later is not enough, because Postgres keeps the one it first started with.

## 3. Start

```bash
docker compose up -d --build
```

The first time it takes a few minutes. The app creates its tables when it starts. Open
<http://localhost:3000>, sign in, and add yourself as the first person. If something is wrong,
`docker compose logs app` says what.

## 4. HTTPS and your domain

The app listens only on the machine it runs on, and speaks plain HTTP. To reach it from elsewhere,
put a proxy with HTTPS in front. With [Caddy](https://caddyserver.com), which gets the certificate
by itself, this is the whole configuration:

```
raices.example.com {
	reverse_proxy 127.0.0.1:3000
}
```

Other proxies need two things: to pass on the `Host`, `X-Forwarded-Host`, `X-Forwarded-Proto` and
`X-Forwarded-For` headers, and to accept uploads of up to 100 MB (`client_max_body_size 101m` in
nginx).

Without HTTPS, the password and the whole tree travel in the clear, so listen on another address
(`RAICES_LISTEN=0.0.0.0:3000`) only on a network you trust.

## Sign-in with Clerk

Instead of the password, people can sign in with a code sent to their email, through
[Clerk](https://clerk.com). The server then needs internet access, and you a free account there.

In the [Clerk dashboard](https://dashboard.clerk.com), create an application. Under **User &
authentication → Email**, choose **Email verification code** both to verify at sign-up and to sign
in, and turn passwords off. Then, depending on where you will open the app:

- **On the same machine**, at `http://localhost:3000`: use the keys of the development instance
  (`pk_test_…` and `sk_test_…`), which every application has from the start.
- **From anywhere else**: create the production instance for a domain of yours, and use its keys
  (`pk_live_…` and `sk_live_…`). It needs that domain and [HTTPS](#4-https-and-your-domain).

Set these in `.env`, and run `docker compose up -d`:

| Variable | Value |
|----------|-------|
| `NUXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Publishable key, from **API Keys** in Clerk. Setting it turns Clerk on and the password off |
| `NUXT_CLERK_SECRET_KEY` | Secret key, from the same page |
| `NUXT_ALLOWED_EMAILS` | Your email. Nobody else gets in, even with an account in your Clerk application |

## Updating

```bash
git pull
docker compose up -d --build
```

The app updates its tables when it starts, so make a [backup](#backups) first.

## Backups

The tree is in the `raices_db` volume, and the photos and documents are in `raices_files`. A
backup needs both:

```bash
docker compose exec -T db pg_dump -U raices -Fc raices > raices.dump
docker compose exec -T app tar -cz -C /data files > raices-files.tar.gz
```

To restore them, **replacing everything there is now**:

```bash
docker compose up -d
docker compose stop app
docker compose exec -T db pg_restore -U raices -d raices --clean --if-exists < raices.dump
docker compose run --rm -T app tar -xz -C /data < raices-files.tar.gz
docker compose up -d
```

`docker compose down` keeps both volumes. `docker compose down --volumes` deletes them, and your
tree with them.

## Without the containers

The app runs on any server with Node 24.15+ or 26 and Postgres (tested with 18). From the repository:

```bash
npm ci
npm run build
DATABASE_URL=postgres://… NUXT_UPLOADS_DIR=/srv/raices/files node .output/server/index.mjs
```

Set `NUXT_PASSWORD` and `NUXT_SESSION_SECRET` too, or the variables of Clerk. Start it from the
repository's folder, because it reads the migrations from `drizzle/`.
