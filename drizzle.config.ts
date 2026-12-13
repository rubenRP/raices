import { defineConfig } from 'drizzle-kit'

const url = process.env.DATABASE_URL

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
