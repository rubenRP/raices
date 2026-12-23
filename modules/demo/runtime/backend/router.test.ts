import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { matchRoute, sortRoutes, toRoute } from './router'

const files = readdirSync(fileURLToPath(new URL('../../../../server/api', import.meta.url)), { recursive: true, encoding: 'utf8' })
  .map(file => file.replaceAll('\\', '/'))
  .filter(file => file.endsWith('.ts'))
const routes = sortRoutes(files.map(file => ({ ...toRoute(file), file })))

describe('demo router', () => {
  it('reads the method and path from the file name', () => {
    expect(toRoute('graph.get.ts')).toEqual({ method: 'GET', path: '/api/graph' })
    expect(toRoute('persons/index.post.ts')).toEqual({ method: 'POST', path: '/api/persons' })
    expect(toRoute('families/[id]/children/[childId].delete.ts')).toEqual({ method: 'DELETE', path: '/api/families/:id/children/:childId' })
    expect(() => toRoute('persons/index.ts')).toThrow()
  })

  it('reaches every route of the server', () => {
    for (const { method, path, file } of routes) {
      expect(matchRoute(routes, method, path.replace(/:\w+/g, 'some-id'))?.route.file).toBe(file)
    }
  })

  it('prefers fixed segments to parameters', () => {
    expect(matchRoute(routes, 'GET', '/api/media/upload-config')?.route.path).toBe('/api/media/upload-config')
    expect(matchRoute(routes, 'GET', '/api/media/abc')).toMatchObject({ route: { path: '/api/media/:id' }, params: { id: 'abc' } })
  })

  it('finds nothing for other methods and paths', () => {
    expect(matchRoute(routes, 'POST', '/api/graph')).toBeNull()
    expect(matchRoute(routes, 'GET', '/api/persons/')).toBeNull()
    expect(matchRoute(routes, 'GET', '/api/nothing')).toBeNull()
  })
})
