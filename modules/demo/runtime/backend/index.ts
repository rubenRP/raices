import routes from 'virtual:demo-routes'
import { appError } from '~~/server/utils/errors'
import { demoDb } from './database'
import type { DemoEvent } from './nitro'
import { matchRoute } from './router'

/** Starts the database ahead of the first request. */
export async function start(): Promise<void> {
  await demoDb()
}

/** Answers a request to /api like the server would, from the routes in server/api. */
export async function respond(request: Request, path: string): Promise<Response> {
  try {
    // useUpload() asks here first, so no file is ever read.
    if (path === '/api/media/upload-config') throw appError(501, 'demoNoUploads')
    // The link would lead to another copy of the database: they live in each page load.
    if (path === '/api/share-links' && request.method === 'POST') throw appError(501, 'demoNoSharing')
    const match = matchRoute(routes, request.method, path)
    if (!match) throw appError(404, 'notAvailable')
    const headers = new Headers(request.headers)
    const event: DemoEvent = {
      params: match.params,
      query: Object.fromEntries(new URL(request.url).searchParams),
      headers,
      body: await readBytes(request, headers),
      responseHeaders: new Headers()
    }
    return toResponse(await match.route.handler(event), event.responseHeaders)
  } catch (error) {
    return errorResponse(error)
  }
}

async function readBytes(request: Request, headers: Headers): Promise<Uint8Array | null> {
  if (!request.body && request.method === 'GET') return null
  let body: Blob = await request.blob()
  if (headers.get('content-type')?.startsWith('application/gzip')) {
    body = await new Response(body.stream().pipeThrough(new DecompressionStream('gzip'))).blob()
      .catch(() => { throw appError(400, 'gedcomTooLargeOrDamaged', { max: 50 }) })
    headers.delete('content-type')
  }
  return new Uint8Array(await body.arrayBuffer())
}

function toResponse(result: unknown, headers: Headers): Response {
  if (result === null || result === undefined) return new Response(null, { status: 204, headers })
  if (typeof result === 'string') return new Response(result, { headers })
  headers.set('content-type', 'application/json')
  return new Response(JSON.stringify(result), { headers })
}

/** The error body Nitro sends, which useErrorMessage() reads. */
function errorResponse(error: unknown): Response {
  const { statusCode, status, statusMessage, statusText, message, data } = error as Record<string, unknown>
  const code = Number(statusCode ?? status) || 500
  if (code === 500) console.error(error)
  return Response.json({ error: true, statusCode: code, statusMessage: statusMessage ?? statusText, message, data }, { status: code })
}
