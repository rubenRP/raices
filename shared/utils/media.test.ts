import { describe, expect, it } from 'vitest'
import { fileExtension, MEDIA_PATHNAME, mediaFileName, mediaPathname, mediaTitle, sha256Hex } from './media'

const link = (label: string, person = false) => ({ label, personId: person ? 'p' : null, familyId: null })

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
    expect(mediaFileName({ title: 'Boda de Juan y María', kind: 'photo', date: { qualifier: 'about', start: { year: 1923, month: 5, day: 2 } }, pathname }))
      .toBe('1923-05-02 Boda de Juan y María.jpg')
    expect(mediaFileName({ title: 'Partida 3/4: bautismo', kind: 'certificate', date: { qualifier: 'exact', start: { year: 1890 } }, pathname }))
      .toBe('1890 Partida 3 4 bautismo.jpg')
    expect(mediaFileName({ title: '', kind: 'other', date: null, pathname: 'media/uuid/IMG_1.png' })).toBe('Archivo.png')
    expect(mediaFileName({ title: '', kind: 'photo', links: [link('Ramona Álvarez', true)], date: { qualifier: 'about', start: { year: 1990 } }, pathname }))
      .toBe('1990 Foto de Ramona Álvarez.jpg')
  })
})

describe('media titles', () => {
  it('keeps a typed title', () => {
    expect(mediaTitle({ title: ' Retrato de boda ', kind: 'photo', links: [link('Ramona', true)] })).toBe('Retrato de boda')
  })

  it('builds one from the kind and the links', () => {
    expect(mediaTitle({ title: '', kind: 'photo' })).toBe('Foto')
    expect(mediaTitle({ title: '', kind: 'photo', links: [link('Ramona Álvarez', true)] })).toBe('Foto de Ramona Álvarez')
    expect(mediaTitle({ title: '', kind: 'photo', links: [link('Ana', true), link('Luis', true)] })).toBe('Foto de Ana y Luis')
    expect(mediaTitle({ title: '', kind: 'photo', links: ['A', 'B', 'C', 'D'].map(n => link(n, true)) })).toBe('Foto de A, B y 2 más')
    expect(mediaTitle({ title: '', kind: 'certificate', links: [link('Bautismo de Juan Pérez')] })).toBe('Partida: Bautismo de Juan Pérez')
    expect(mediaTitle({ title: '', kind: 'document', links: [link('Juan', true), link('Padrón 1900')] })).toBe('Documento de Juan: Padrón 1900')
  })
})
