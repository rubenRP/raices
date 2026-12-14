import { describe, expect, it } from 'vitest'
import { fileExtension, MEDIA_PATHNAME, mediaFileName, mediaPathname, sha256Hex } from './media'

describe('media file names', () => {
  it('hashes content into a stable pathname', async () => {
    const hash = await sha256Hex(new TextEncoder().encode('abc'))
    expect(hash).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    const pathname = mediaPathname(hash, 'jpg')
    expect(pathname).toBe(`media/${hash}.jpg`)
    expect(MEDIA_PATHNAME.test(pathname)).toBe(true)
    expect(MEDIA_PATHNAME.test('media/../x.jpg')).toBe(false)
    expect(MEDIA_PATHNAME.test(`media/${hash}/foto.jpg`)).toBe(false)
  })

  it('takes the extension from the name or the media type', () => {
    expect(fileExtension('Foto Boda.JPEG')).toBe('jpg')
    expect(fileExtension('acta.pdf')).toBe('pdf')
    expect(fileExtension('scan', 'image/png')).toBe('png')
    expect(fileExtension('scan')).toBe('bin')
  })

  it('names downloads after the date and title', () => {
    const pathname = `media/${'a'.repeat(64)}.jpg`
    expect(mediaFileName({ title: 'Boda de Juan y María', date: { qualifier: 'about', start: { year: 1923, month: 5, day: 2 } }, pathname }))
      .toBe('1923-05-02 Boda de Juan y María.jpg')
    expect(mediaFileName({ title: 'Partida 3/4: bautismo', date: { qualifier: 'exact', start: { year: 1890 } }, pathname }))
      .toBe('1890 Partida 3 4 bautismo.jpg')
    expect(mediaFileName({ title: '', date: null, pathname: 'media/uuid/IMG_1.png' })).toBe('archivo.png')
  })
})
