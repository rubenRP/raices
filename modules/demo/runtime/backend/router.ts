/** Nitro's file routing, for the API routes the demo runs in the browser. */
export interface Route {
  method: string
  /** e.g. `/api/persons/:id/names` */
  path: string
}

/** Route of a file in server/api: `persons/[id]/names.post.ts` is `POST /api/persons/:id/names`. */
export function toRoute(file: string): Route {
  const match = /^(.+)\.(get|post|put|patch|delete)\.ts$/.exec(file)
  if (!match) throw new Error(`The demo cannot tell the method of server/api/${file}`)
  const segments = match[1]!.split('/').map(segment => segment.replace(/^\[(\w+)\]$/, ':$1'))
  if (segments.at(-1) === 'index') segments.pop()
  return { method: match[2]!.toUpperCase(), path: ['/api', ...segments].join('/') }
}

/** Fixed segments before parameters, so `/api/media/upload` is not taken for a media id. */
export function sortRoutes<T extends Route>(routes: T[]): T[] {
  const key = (route: Route) => route.path.split('/').map(segment => (segment.startsWith(':') ? '1' : '0')).join('')
  return [...routes].sort((a, b) => key(a).localeCompare(key(b)) || a.path.localeCompare(b.path))
}

export function matchRoute<T extends Route>(routes: T[], method: string, path: string): { route: T, params: Record<string, string> } | null {
  const segments = path.split('/')
  for (const route of routes) {
    const pattern = route.path.split('/')
    if (route.method !== method || pattern.length !== segments.length) continue
    if (!pattern.every((part, i) => (part.startsWith(':') ? segments[i] : part === segments[i]))) continue
    const params = Object.fromEntries(pattern.flatMap((part, i) => (part.startsWith(':') ? [[part.slice(1), decodeURIComponent(segments[i]!)]] : [])))
    return { route, params }
  }
  return null
}
