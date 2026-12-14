import type { MediaItem } from '#shared/types/api'
import type { FuzzyDate } from '#shared/utils/dates'
import type { MediaLinkTarget } from '#shared/utils/schemas'
import type { MediaKind } from '#shared/constants/domain'
import { fileExtension, mediaPathname, sha256Hex } from '#shared/utils/media'

export interface UploadMeta {
  kind: MediaKind
  title?: string
  description?: string | null
  date?: FuzzyDate | null
  placeId?: string | null
  links?: MediaLinkTarget[]
}

/**
 * Uploads a file and registers it as media. In production the browser sends the file straight to
 * the private Vercel Blob store (no 4.5 MB function body limit); locally it goes to .data/uploads.
 * Files are stored as media/<sha256>.<ext>; uploading a file that is already there links the
 * existing item instead (`duplicate: true`).
 */
export function useUpload() {
  const api = useApi()
  const progress = ref<number | null>(null)
  let mode: 'blob' | 'local' | null = null

  async function upload(file: File, meta: UploadMeta): Promise<MediaItem & { duplicate: boolean }> {
    mode ??= (await api<{ mode: 'blob' | 'local' }>('/api/media/upload-config')).mode
    progress.value = 0
    try {
      let stored: { pathname: string, contentType: string, size: number }
      if (mode === 'blob') {
        const { uploadPresigned } = await import('@vercel/blob/client')
        const pathname = mediaPathname(await sha256Hex(await file.arrayBuffer()), fileExtension(file.name, file.type))
        const result = await uploadPresigned(pathname, file, {
          access: 'private',
          handleUploadUrl: '/api/media/upload',
          multipart: file.size > 10 * 1024 * 1024,
          contentType: file.type || undefined,
          onUploadProgress: ({ percentage }) => { progress.value = percentage }
        })
        stored = { pathname: result.pathname, contentType: result.contentType || file.type || 'application/octet-stream', size: file.size }
      } else {
        const form = new FormData()
        form.append('file', file)
        stored = await api('/api/media/local-upload', { method: 'POST', body: form })
      }
      progress.value = 100
      return await api<MediaItem & { duplicate: boolean }>('/api/media', {
        method: 'POST',
        body: {
          ...stored,
          kind: meta.kind,
          title: meta.title ?? file.name.replace(/\.[^.]+$/, ''),
          description: meta.description ?? null,
          date: meta.date ?? null,
          placeId: meta.placeId ?? null,
          links: meta.links ?? []
        }
      })
    } finally {
      progress.value = null
    }
  }

  return { upload, progress }
}

/** Guess the kind from the file: images are photos, PDFs documents. */
export function guessMediaKind(file: File): MediaKind {
  if (file.type.startsWith('image/')) return 'photo'
  if (file.type === 'application/pdf') return 'document'
  return 'other'
}
