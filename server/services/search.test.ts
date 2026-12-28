import { beforeAll, describe, expect, it } from 'vitest'
import { SEARCH_LIMIT } from '../../shared/utils/search'
import { citationInputSchema, eventInputSchema, personInputSchema, personNameInputSchema, placeInputSchema, repositoryInputSchema, sourceInputSchema } from '../../shared/utils/schemas'
import { createLocalDb } from '../db/local'
import type { Db } from '../utils/db'
import { createEvent } from './events'
import { addName, createPerson, listPersonsWithNames } from './people'
import { createPlace } from './places'
import { search } from './search'
import { createCitation, createRepository, createSource } from './sources'

let db: Db
const id: Record<string, string> = {}

beforeAll(async () => {
  db = await createLocalDb()
  await createPlace(db, placeInputSchema.parse({ name: 'Lalín', province: 'Pontevedra' }))
  await createPlace(db, placeInputSchema.parse({ name: 'A Xesta', municipality: 'Lalín', province: 'Pontevedra' }))
  await createPlace(db, placeInputSchema.parse({ name: 'Bembibre', province: 'León', notes: 'Aquí tenía el molino la familia Núñez.' }))

  const archive = await createRepository(db, repositoryInputSchema.parse({ name: 'Archivo Diocesano de Astorga' }))
  const book = await createSource(db, sourceInputSchema.parse({ title: 'Libro 3 de bautismos', kind: 'parish_register', repositoryId: archive.id, callNumber: 'Sig. 100%_A' }))
  await createSource(db, sourceInputSchema.parse({ title: 'Catastro de Ensenada', author: 'Marqués de la Ensenada', notes: 'Falta el folio de Bembibre.' }))
  id.book = book.id

  id.manuel = (await createPerson(db, personInputSchema.parse({ givenNames: 'Manuel', surname1: 'García' }))).id
  await addName(db, id.manuel, personNameInputSchema.parse({ givenNames: ' Emmanuel ', surname1: 'Garzía' }))
  await addName(db, id.manuel, personNameInputSchema.parse({ surname1: 'Garcias' }))
  id.ana = (await createPerson(db, personInputSchema.parse({ givenNames: 'Ana' }))).id
  const baptism = await createEvent(db, eventInputSchema.parse({ type: 'baptism', participants: [{ personId: id.manuel, role: 'principal' }] }))
  const cite = (input: Parameters<typeof citationInputSchema.parse>[0]) => createCitation(db, citationInputSchema.parse(input), 'es')
  id.baptism = (await cite({
    sourceId: book.id, eventId: baptism.id, detail: 'Folio 45v',
    transcription: `En el lugar de San Andrés. ${'Palabras de relleno. '.repeat(60)}Hijo de José Núñez, labrador. ${'Palabras de relleno. '.repeat(60)}`
  })).id
  await cite({ sourceId: book.id, personId: id.ana, notes: 'La tinta está corrida.' })
}, 30_000)

const find = (query: string) => search(db, query, 'es')

describe('search', () => {
  it('finds places without accents, first the ones named so', async () => {
    const { places } = await find('lalin')
    expect(places).toMatchObject({ total: 2, items: [{ name: 'Lalín' }, { name: 'A Xesta' }] })
    expect((await find('LALÍN pontevedra xesta')).places.items.map(p => p.name)).toEqual(['A Xesta'])
  })

  it('finds sources by their fields and their archive', async () => {
    expect((await find('bautismos astorga')).sources).toMatchObject({ total: 1, items: [{ title: 'Libro 3 de bautismos', repositoryName: 'Archivo Diocesano de Astorga', excerpt: null }] })
    expect((await find('marques')).sources.items.map(s => s.title)).toEqual(['Catastro de Ensenada'])
  })

  it('shows the notes when the match is in them', async () => {
    const { places, sources } = await find('bembibre')
    expect(sources.items).toMatchObject([{ title: 'Catastro de Ensenada', excerpt: 'Falta el folio de Bembibre.' }])
    expect(places.items).toMatchObject([{ name: 'Bembibre', excerpt: null }])
    expect((await find('molino nunez')).places.items).toMatchObject([{ name: 'Bembibre', excerpt: 'Aquí tenía el molino la familia Núñez.' }])
  })

  it('finds words of a transcription and shows them in context', async () => {
    const { citations } = await find('nunez labrador')
    expect(citations.total).toBe(1)
    expect(citations.items[0]).toMatchObject({ id: id.baptism, sourceId: id.book, sourceTitle: 'Libro 3 de bautismos', detail: 'Folio 45v', targetLabel: 'Bautismo de Manuel García' })
    expect(citations.items[0]!.excerpt).toContain('Hijo de José Núñez, labrador.')
    expect(citations.items[0]!.excerpt!.length).toBeLessThan(200)
  })

  it('finds a citation by where it is in the source, and by its notes', async () => {
    expect((await find('folio 45v')).citations.items).toMatchObject([{ id: id.baptism, excerpt: null }])
    expect((await find('tinta esta')).citations.items).toMatchObject([{ targetLabel: 'Ana', excerpt: 'La tinta está corrida.' }])
  })

  it('needs every word', async () => {
    expect(await find('labrador jornalero')).toEqual({ places: { items: [], total: 0 }, sources: { items: [], total: 0 }, citations: { items: [], total: 0 } })
    expect((await find('  ')).places.total).toBe(0)
  })

  it('takes the characters LIKE treats specially as they are', async () => {
    expect((await find('100%_a')).sources.total).toBe(1)
    expect((await find('l%n')).places.total).toBe(0)
    expect((await find('lal_n')).places.total).toBe(0)
    expect((await find('\\')).places.total).toBe(0)
  })

  it('gives the first ones and says how many there are', async () => {
    for (let i = 0; i < SEARCH_LIMIT + 3; i++) await createPlace(db, placeInputSchema.parse({ name: `Vilanova ${i}` }))
    const { places } = await find('vilanova')
    expect(places.items).toHaveLength(SEARCH_LIMIT)
    expect(places.total).toBe(SEARCH_LIMIT + 3)
  })
})

describe('listPersonsWithNames', () => {
  it('gives everyone with their other names', async () => {
    const people = await listPersonsWithNames(db)
    expect(people.map(p => [p.givenNames, p.otherNames])).toEqual([['Ana', []], ['Manuel', ['Emmanuel Garzía', 'Garcias']]])
  })
})
