import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createI18n } from 'vue-i18n'
import { describe, expect, it } from 'vitest'
import en from './en/index'
import es from './es/index'

type Tree = { [key: string]: string | Tree }

function leaves(tree: Tree, prefix = ''): Array<[string, string]> {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string' ? [[`${prefix}${key}`, value] as [string, string]] : leaves(value, `${prefix}${key}.`))
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.(vue|ts)$/.test(entry.name) ? [path] : []
  })
}

describe('message catalogs', () => {
  it('have the same keys in every language', () => {
    expect(leaves(en as Tree).map(([key]) => key)).toEqual(leaves(es as Tree).map(([key]) => key))
  })

  it.each([['es', es], ['en', en]] as const)('compile in %s', (_locale, messages) => {
    const errors: string[] = []
    // Compiles every message with vue-i18n itself: a stray "@" or brace fails here, not in the app.
    const i18n: unknown = createI18n({ legacy: false, locale: 'xx', messages: { xx: messages }, missingWarn: false, fallbackWarn: false } as never)
    const { t } = (i18n as { global: { t: (key: string, named: Record<string, unknown>, plural: number) => string } }).global
    for (const [key] of leaves(messages as Tree)) {
      try {
        const text = t(key, { n: 2, count: 2 }, 2)
        if (text === key) errors.push(`${key}: not resolved`)
      } catch (error) {
        errors.push(`${key}: ${(error as Error).message}`)
      }
    }
    expect(errors).toEqual([])
  })

  it('have every key the app uses literally', () => {
    const known = new Set(leaves(es as Tree).map(([key]) => key))
    const missing: string[] = []
    for (const file of sourceFiles(join(__dirname, '../../app'))) {
      const text = readFileSync(file, 'utf8')
      for (const match of text.matchAll(/\b(?:t|\$t|te)\(\s*'([\w.]+)'|keypath="([\w.]+)"/g)) {
        const key = match[1] ?? match[2]!
        if (!known.has(key)) missing.push(`${file.split('/app/')[1]}: ${key}`)
      }
    }
    expect(missing).toEqual([])
  })
})
