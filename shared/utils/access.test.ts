import { describe, expect, it } from 'vitest'
import { isAllowed, parseAllowlist } from './access'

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
