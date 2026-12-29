import { describe, expect, it } from 'vitest'
import { isAllowed, isPublicApiRequest, newShareToken, parseAllowlist } from './access'

describe('parseAllowlist', () => {
  it('splits on commas, semicolons and spaces and lowercases', () => {
    expect(parseAllowlist(' A@x.com, b@y.org;c@z.es  d@w.net ')).toEqual(['a@x.com', 'b@y.org', 'c@z.es', 'd@w.net'])
  })

  it('returns an empty list for empty values', () => {
    expect(parseAllowlist('')).toEqual([])
    expect(parseAllowlist(undefined)).toEqual([])
  })
})

describe('isAllowed', () => {
  it('matches case-insensitively', () => {
    expect(isAllowed(['Me@Example.com'], ['me@example.com'])).toBe(true)
  })

  it('rejects users not on the list', () => {
    expect(isAllowed(['other@example.com'], ['me@example.com'])).toBe(false)
  })

  it('fails closed when the allowlist is empty', () => {
    expect(isAllowed(['me@example.com'], [])).toBe(false)
  })
})

describe('isPublicApiRequest', () => {
  const token = newShareToken()
  const id = '0b6f4f3a-5a7e-4c1e-9a4b-2f1d3c4b5a6e'

  it('lets a share link read its content and its files', () => {
    expect(isPublicApiRequest('GET', `/api/shared/${token}`)).toBe(true)
    expect(isPublicApiRequest('GET', `/api/shared/${token}?x=1`)).toBe(true)
    expect(isPublicApiRequest('GET', `/api/shared/${token}/media/${id}?download=1`)).toBe(true)
  })

  it('lets anyone sign in and out', () => {
    expect(isPublicApiRequest('GET', '/api/session')).toBe(true)
    expect(isPublicApiRequest('POST', '/api/session')).toBe(true)
    expect(isPublicApiRequest('DELETE', '/api/session?x=1')).toBe(true)
  })

  it.each([
    ['PUT', '/api/session'],
    ['GET', '/api/session/../persons'],
    ['GET', '/api/sessions'],
    ['GET', '/api/persons?/api/session'],
    ['POST', `/api/shared/${token}`],
    ['GET', '/api/share-links'],
    ['GET', '/api/persons'],
    ['GET', '/api/shared/'],
    ['GET', `/api/shared/${token.slice(1)}`],
    ['GET', `/api/shared/${token}/../../persons`],
    ['GET', `/api/shared/${token}/media/${id}/../../../../persons`],
    ['GET', `/api/shared/${token}%2f..%2f..%2fpersons`],
    ['GET', `/api/persons?/api/shared/${token}`]
  ])('keeps %s %s behind the session', (method, path) => {
    expect(isPublicApiRequest(method, path)).toBe(false)
  })
})

describe('newShareToken', () => {
  it('is 128 bits in hex, different each time', () => {
    const tokens = Array.from({ length: 50 }, newShareToken)
    expect(tokens.every(t => /^[0-9a-f]{32}$/.test(t))).toBe(true)
    expect(new Set(tokens).size).toBe(50)
  })
})
