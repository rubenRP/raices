import { describe, expect, it } from 'vitest'
import { enumItems, enumLabel, eventValueLabel } from './labels'
import { localeFromAcceptLanguage, toLocale } from './locale'

describe('locales', () => {
  it('reads language tags', () => {
    expect(toLocale('en-GB')).toBe('en')
    expect(toLocale('ES')).toBe('es')
    expect(toLocale('fr')).toBeNull()
    expect(toLocale(undefined)).toBeNull()
  })

  it('picks the preferred supported language of an Accept-Language header', () => {
    expect(localeFromAcceptLanguage('fr-FR,fr;q=0.9,en;q=0.8,es;q=0.7')).toBe('en')
    expect(localeFromAcceptLanguage('es-ES,es;q=0.9,en;q=0.8')).toBe('es')
    expect(localeFromAcceptLanguage('en;q=0.5,es;q=0.9')).toBe('es')
    expect(localeFromAcceptLanguage('de')).toBeNull()
    expect(localeFromAcceptLanguage('')).toBeNull()
  })
})

describe('enum labels', () => {
  it('labels domain values in each language', () => {
    expect(enumLabel('eventType', 'baptism', 'es')).toBe('Bautismo')
    expect(enumLabel('eventType', 'baptism', 'en')).toBe('Baptism')
    expect(enumItems('sex', ['female', 'male'], 'en')).toEqual([{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }])
    expect(eventValueLabel('occupation', 'en')).toBe('Occupation or trade')
    expect(eventValueLabel('birth', 'en')).toBeUndefined()
  })
})
