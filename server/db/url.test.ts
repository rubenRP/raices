import { describe, expect, it } from 'vitest'
import { isNeonUrl } from './url'

describe('isNeonUrl', () => {
  it.each([
    'postgresql://user:pass@ep-cool-name-123456.eu-central-1.aws.neon.tech/neondb?sslmode=require',
    'postgres://user:p%40ss@ep-cool-name-123456-pooler.westus3.azure.neon.tech:5432/neondb?sslmode=require&channel_binding=require',
    'postgres://default:pass@ep-cool-name-123456-pooler.eu-central-1.postgres.vercel-storage.com/verceldb'
  ])('knows %s', (url) => {
    expect(isNeonUrl(url)).toBe(true)
  })

  it.each([
    'postgres://raices:pass@db:5432/raices',
    'postgres://raices:pass@localhost/raices',
    'postgres://neon.tech:pass@example.com/neon.tech',
    'postgres://raices:pass@notneon.tech/raices',
    'not a url',
    ''
  ])('leaves %s to the ordinary driver', (url) => {
    expect(isNeonUrl(url)).toBe(false)
  })
})
