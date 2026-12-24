import { mkdirSync } from 'node:fs'
import { defineConfig } from 'drizzle-kit'

const url = process.env.DATABASE_URL

if (!url) {
  // A preview build can do without a database, but a production one would publish a broken app.
  if (process.env.VERCEL_ENV === 'production') throw new Error('DATABASE_URL is not set')
  // PGlite creates its own folder, but not the one above, which a fresh clone does not have.
  mkdirSync('./.data', { recursive: true })
}

export default url
  ? defineConfig({
      schema: './server/db/schema.ts',
      out: './drizzle',
      dialect: 'postgresql',
      dbCredentials: { url }
    })
  : defineConfig({
      schema: './server/db/schema.ts',
      out: './drizzle',
      dialect: 'postgresql',
      driver: 'pglite',
      dbCredentials: { url: './.data/pglite' }
    })
