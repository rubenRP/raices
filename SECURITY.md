# Security

A family tree holds other people's data, much of it about people still alive, so security
reports are welcome and taken seriously.

## Reporting a vulnerability

Please do not open a public issue. Report it privately on GitHub: in this repository, go to
**Security → Report a vulnerability**.

Include what is affected, the steps to reproduce it (or a proof of concept), the impact you
expect, and the commit you tested.

Raíces is maintained by one person in their spare time. You should get an answer within two
weeks. Confirmed vulnerabilities are fixed before they are disclosed, and the advisory credits
you unless you prefer otherwise.

## Supported versions

Only the latest commit on `main` gets security fixes. Keep your copy up to date.

## Security model

- **Who gets in**: every `/api` request needs a session, except the share links below and
  `/api/session`, which signs in and out. A copy uses one of two ways to sign in, chosen by whether
  Clerk's publishable key is set:
  - **Password** (`NUXT_PASSWORD`, at least 12 characters). The session is a cookie sealed with a key
    made from the password and `NUXT_SESSION_SECRET`: `HttpOnly`, `SameSite=Lax`, `Secure` over
    HTTPS, and valid for 30 days. Changing either variable closes every session; signing out only
    forgets the cookie of that browser. Without both variables nobody gets in. After 10 wrong
    passwords in 15 minutes an address has to wait, and after 100 everyone does, though sessions
    already open go on. The address is the last one in `X-Forwarded-For`, so without a proxy in
    front it can be made up, and only the second limit holds.
  - **Clerk**: the user needs a verified email on `NUXT_ALLOWED_EMAILS`. An empty list lets nobody
    in. The decision is cached per user for up to ten minutes. The password does nothing here.
- **Share links** are the only way in without a session. `GET /api/shared/:token` and
  `GET /api/shared/:token/media/:id` are matched by their whole path, and the token is 128 random
  bits. They answer with the people drawn in one tree, or with one person's page, and with the
  files that it shows. What a link leaves out (living people, files, notes) is removed on the
  server. A withdrawn link stops working at once, though a browser may keep a file it already
  loaded for up to an hour. Links do not expire, and anyone who has one can pass it on.
- **Everyone who gets in is trusted**: Raíces is single-user. Whoever has the
  password, or an allowed account, can read, change and delete the whole tree; several emails on the
  list share one tree with equal rights.
- **Pages** are a client-side app with no data in them. All data comes through `/api`.
- **Files** live in a private Vercel Blob store, or in a folder of your own server
  (`NUXT_UPLOADS_DIR`). The browser uploads them straight to the store with a short-lived token that
  `/api` issues after the same check, for content-hash paths only, or to the server through `/api`.
  They are read only through `GET /api/media/:id/file`, again after the check, or through a share
  link that shows them, and Blob URLs are never sent to the browser. Images and PDFs are shown
  inline; any other type is forced to download, with
  `Content-Security-Policy: default-src 'none'; sandbox`, so an uploaded HTML or SVG file cannot
  run scripts in the app.
- **Living people** are hidden from the GEDCOM export and from share links unless the user asks to
  include them.
- **Development**: `NUXT_DEV_AUTH_BYPASS` skips the sign-in only in development builds;
  production builds ignore it.

## In scope

- Reaching data or files without a session, or getting around the password, its limits or the
  allowlist.
- Reading, replacing or listing stored files other than through the app, or leaking Blob URLs.
- Script injection through names, notes, transcriptions, imported GEDCOM files or uploaded
  files.
- SQL injection, or making the server request URLs of the attacker's choice (the place search
  forwards text to CartoCiudad and Photon).
- A GEDCOM export or a share link that leaks the data of living people when it should hide them.
- A share link that gives access to anything it does not show, or that works after it is withdrawn.

## Out of scope

- Anything an allowed user can do to the tree: they own it.
- Mistakes in your own deployment, such as a public Blob store, a database open to the
  internet, a password that is easy to guess, an allowlist with emails you do not control, or a `DATABASE_URL` in Vercel's Preview
  environment (see [docs/deployment.md](docs/deployment.md)).
- Vulnerabilities in Clerk, Vercel, Neon or a dependency: report them upstream. Tell us if
  Raíces needs an update because of one.
- Denial of service through sheer volume of requests. Apart from the
  sign-in, rate limiting is left to the host.
