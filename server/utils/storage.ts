import { randomUUID } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, rename, rm, rmdir, stat, writeFile } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'
import { Readable } from 'node:stream'

/**
 * File storage: a folder (NUXT_UPLOADS_DIR) on a server of your own, or a private Vercel Blob store
 * (BLOB_READ_WRITE_TOKEN, or BLOB_STORE_ID with OIDC). Local development without any of them keeps
 * files under .data/uploads.
 */
export type StorageMode = 'blob' | 'local'

export function storageMode(): StorageMode {
  if (uploadsDir()) return 'local'
  if (blobToken() || blobStoreId()) return 'blob'
  if (import.meta.dev) return 'local'
  throw appError(500, 'storageMissing')
}

function localRoot(): string {
  return resolve(uploadsDir() || '.data/uploads')
}

function localPath(pathname: string): string {
  const path = resolve(join(localRoot(), pathname))
  if (!path.startsWith(localRoot() + sep)) throw appError(400, 'invalidPath')
  return path
}

export async function saveLocalFile(pathname: string, data: Uint8Array): Promise<void> {
  const path = localPath(pathname)
  await mkdir(dirname(path), { recursive: true })
  // Under another name until it is whole: files are named by their content, and a write cut short
  // would leave half of one under the name of all of it.
  const partial = `${path}.${randomUUID()}.part`
  try {
    await writeFile(partial, data)
    await rename(partial, path)
  } catch (error) {
    await rm(partial, { force: true })
    throw error
  }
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
  // Older uploads have their own media/<uuid>/ folder; drop it once empty (fails harmlessly otherwise).
  if (dirname(path) !== join(localRoot(), 'media')) await rmdir(dirname(path)).catch(() => {})
}
