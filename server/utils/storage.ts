import { createReadStream } from 'node:fs'
import { mkdir, rm, rmdir, stat, writeFile } from 'node:fs/promises'
import { dirname, join, normalize } from 'node:path'
import { Readable } from 'node:stream'

/**
 * File storage. Production uses a private Vercel Blob store (BLOB_READ_WRITE_TOKEN, or BLOB_STORE_ID
 * with OIDC); local development without either keeps files under .data/uploads.
 */
export type StorageMode = 'blob' | 'local'

const LOCAL_ROOT = '.data/uploads'

export function storageMode(): StorageMode {
  if (blobToken() || blobStoreId()) return 'blob'
  if (import.meta.dev) return 'local'
  throw createError({ statusCode: 500, statusMessage: 'Falta conectar el almacén de Vercel Blob (BLOB_STORE_ID o BLOB_READ_WRITE_TOKEN).' })
}

function localPath(pathname: string): string {
  const path = normalize(join(LOCAL_ROOT, pathname))
  if (!path.startsWith(normalize(LOCAL_ROOT))) throw createError({ statusCode: 400, statusMessage: 'Ruta no válida.' })
  return path
}

export async function saveLocalFile(pathname: string, data: Uint8Array): Promise<void> {
  const path = localPath(pathname)
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, data)
}

export async function readStoredFile(pathname: string): Promise<{ stream: ReadableStream, size: number | null } | null> {
  if (storageMode() === 'blob') {
    const { get } = await import('@vercel/blob')
    const result = await get(pathname, { access: 'private', ...blobAuth() })
    if (!result || result.statusCode !== 200) return null
    return { stream: result.stream, size: result.blob.size }
  }
  const path = localPath(pathname)
  const info = await stat(path).catch(() => null)
  if (!info) return null
  return { stream: Readable.toWeb(createReadStream(path)) as ReadableStream, size: info.size }
}

export async function deleteStoredFile(pathname: string): Promise<void> {
  if (storageMode() === 'blob') {
    const { del } = await import('@vercel/blob')
    await del(pathname, blobAuth())
    return
  }
  const path = localPath(pathname)
  await rm(path, { force: true })
  // Each upload has its own media/<uuid>/ folder; drop it once empty (fails harmlessly otherwise).
  await rmdir(dirname(path)).catch(() => {})
}

/** Pathname for a new upload: media/<random>/<safe file name>. */
export function newMediaPathname(fileName: string): string {
  const safe = fileName
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\w.-]+/g, '-')
    .replace(/-+/g, '-')
    .slice(-120) || 'archivo'
  return `media/${crypto.randomUUID()}/${safe}`
}
