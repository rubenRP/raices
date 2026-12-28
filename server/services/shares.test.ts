import { beforeAll, describe, expect, it } from 'vitest'
import type { z } from 'zod'
import type { SharedPerson, SharedTree } from '../../shared/types/api'
import { addRelativeSchema, citationInputSchema, eventInputSchema, mediaInputSchema, type mediaLinkTargetSchema, personInputSchema, personNameInputSchema, personPatchSchema, placeInputSchema, shareLinkInputSchema, sourceInputSchema, taskInputSchema, type ShareLinkInput } from '../../shared/utils/schemas'
import { createLocalDb } from '../db/local'
import type { Db } from '../utils/db'
import { createEvent } from './events'
import { createMedia } from './media'
import { addName, addRelative, createPerson, deletePerson, updatePerson } from './people'
import { createPlace } from './places'
import { createShareLink, deleteAllShareLinks, deleteShareLink, getSharedMedia, getSharedView, listShareLinks } from './shares'
import { createCitation, createSource } from './sources'
import { createTask } from './tasks'

const NOW = new Date('2026-06-01T00:00:00Z')

let db: Db
/** Ids by name. Ramón (1890–1960) and Josefa have Manuel (living), whose daughter is Lucía (living). */
const id: Record<string, string> = {}
const media: Record<string, string> = {}

const relative = async (of: string, input: Parameters<typeof addRelativeSchema.parse>[0]) => addRelative(db, id[of]!, addRelativeSchema.parse(input))
const event = (input: Parameters<typeof eventInputSchema.parse>[0]) => createEvent(db, eventInputSchema.parse(input))
const principal = (name: string) => ({ personId: id[name]!, role: 'principal' as const })
const year = (n: number) => ({ qualifier: 'exact' as const, start: { year: n } })
const share = (input: ShareLinkInput) => createShareLink(db, shareLinkInputSchema.parse(input), 'es', NOW)
const tree = async (token: string) => await getSharedView(db, token, 'es', NOW) as SharedTree
const page = async (token: string) => await getSharedView(db, token, 'es', NOW) as SharedPerson

/** Where Ramón is in his portrait. */
const FACE = { x: 0.4, y: 0.1, width: 0.2, height: 0.3 }

let files = 0
async function file(name: string, links: Array<z.input<typeof mediaLinkTargetSchema>>) {
  const pathname = `media/${(++files).toString(16).padStart(64, '0')}.jpg`
  const item = await createMedia(db, mediaInputSchema.parse({ pathname, contentType: 'image/jpeg', size: 1, links }), 'es')
  media[name] = item.id
}

beforeAll(async () => {
  db = await createLocalDb()
  id.ramon = (await createPerson(db, personInputSchema.parse({ givenNames: 'Ramón', surname1: 'Varela', sex: 'male', notes: 'Dicen que emigró.' }))).id
  const couple = await relative('ramon', { kind: 'partner', newPerson: { givenNames: 'Josefa', surname1: 'Iglesias', sex: 'female' } })
  id.josefa = couple.relativeId
  id.manuel = (await relative('ramon', { kind: 'child', familyId: couple.familyId, newPerson: { givenNames: 'Manuel', surname1: 'Varela', sex: 'male', living: true, notes: 'Secreto' } })).relativeId
  id.elena = (await relative('ramon', { kind: 'child', familyId: couple.familyId, newPerson: { givenNames: 'Elena', surname1: 'Varela', sex: 'female' } })).relativeId
  const union = await relative('manuel', { kind: 'partner', newPerson: { givenNames: 'Carmen', sex: 'female' } })
  id.carmen = union.relativeId
  id.lucia = (await relative('manuel', { kind: 'child', familyId: union.familyId, newPerson: { givenNames: 'Lucía', surname1: 'Varela', sex: 'female' } })).relativeId
  id.stranger = (await createPerson(db, personInputSchema.parse({ givenNames: 'Ajeno' }))).id

  const place = await createPlace(db, placeInputSchema.parse({ name: 'Lalín', latitude: 42.66, longitude: -8.11 }))
  const baptism = await event({
    type: 'baptism', date: year(1890), placeId: place.id, notes: 'Folio roto',
    participants: [principal('ramon'), { personId: id.josefa, role: 'godparent' }, { personId: id.manuel, role: 'witness' }]
  })
  await event({ type: 'death', date: year(1960), participants: [principal('ramon')] })
  await event({ type: 'birth', date: year(1930), participants: [principal('manuel')] })
  await event({ type: 'birth', date: year(1927), participants: [principal('elena')] })
  // Nobody flagged Lucía as living, but she was born in 1980 and has no death on record.
  const birth = await event({ type: 'birth', date: year(1980), participants: [principal('lucia'), { personId: id.ramon, role: 'godparent' }] })
  await event({ type: 'marriage', date: year(1975), familyId: union.familyId })

  const source = await createSource(db, sourceInputSchema.parse({ title: 'Libro de bautismos' }))
  await createCitation(db, citationInputSchema.parse({ sourceId: source.id, eventId: baptism.id, detail: 'f. 12', notes: 'Revisar' }), 'es')
  await createCitation(db, citationInputSchema.parse({ sourceId: source.id, eventId: birth.id, detail: 'f. 99' }), 'es')
  await addName(db, id.ramon, personNameInputSchema.parse({ givenNames: 'Raimundo', note: 'En el padrón' }))
  await createTask(db, taskInputSchema.parse({ title: 'Pedir la partida', personId: id.ramon }))

  await file('portrait', [{ personId: id.ramon, region: FACE }])
  await file('group', [{ personId: id.ramon }, { personId: id.manuel }])
  await file('baptism', [{ eventId: baptism.id }])
  await file('unrelated', [{ personId: id.stranger }])
  await updatePerson(db, id.ramon, personPatchSchema.parse({ photoMediaId: media.portrait }))
}, 30_000)

describe('links', () => {
  it('are listed until they are deleted', async () => {
    const link = await share({ kind: 'tree', personId: id.ramon!, up: 1, down: 4 })
    expect(link).toMatchObject({ kind: 'tree', personName: 'Ramón Varela', up: 1, down: 4, includeLiving: false, includeMedia: false, includeNotes: false })
    expect(link.token).toMatch(/^[0-9a-f]{32}$/)
    expect((await listShareLinks(db, 'es')).map(l => l.id)).toContain(link.id)

    await deleteShareLink(db, link.id)
    expect((await listShareLinks(db, 'es')).map(l => l.id)).not.toContain(link.id)
    await expect(getSharedView(db, link.token, 'es')).rejects.toMatchObject({ statusCode: 404, data: { code: 'shareLinkNotFound' } })
  })

  it('go with their person', async () => {
    const someone = await createPerson(db, personInputSchema.parse({ givenNames: 'Efímero' }))
    const { token } = await share({ kind: 'person', personId: someone.id })
    await deletePerson(db, someone.id)
    await expect(getSharedView(db, token, 'es')).rejects.toMatchObject({ statusCode: 404 })
  })
})

describe('a shared tree', () => {
  it('has only the people drawn, and hides the living', async () => {
    const { token } = await share({ kind: 'tree', personId: id.ramon!, up: 1, down: 1 })
    const view = await tree(token)
    const byId = new Map(view.graph.persons.map(p => [p.id, p]))
    // Lucía is two generations below; Ajeno is not related.
    expect([...byId.keys()].sort()).toEqual([id.ramon, id.josefa, id.manuel, id.carmen, id.elena].sort())
    expect(view.personName).toBe('Ramón Varela')
    expect(byId.get(id.manuel!)).toEqual({
      id: id.manuel, givenNames: 'Privado', surname1: '', surname2: '', nickname: null, sex: 'male',
      living: true, photoMediaId: null, photoRegion: null, birth: null, death: null, occupation: null
    })
    // Born 99 years before, no death on record.
    expect(byId.get(id.elena!)?.givenNames).toBe('Privado')
    expect(JSON.stringify(view)).not.toMatch(/Manuel|Elena|Lucía|Ajeno|1930|1927|Secreto|emigró/)
  })

  it('does not carry the other names people are recorded under', async () => {
    const { token } = await share({ kind: 'tree', personId: id.ramon! })
    expect(JSON.stringify(await tree(token))).not.toMatch(/Raimundo|otherNames/)
  })

  it('does not name a living person at its centre', async () => {
    const { token } = await share({ kind: 'tree', personId: id.manuel! })
    const view = await tree(token)
    expect(view.personName).toBeNull()
    expect(JSON.stringify(view)).not.toMatch(/Manuel|Lucía/)
  })

  it('shows the living, photos included, when asked to', async () => {
    const { token } = await share({ kind: 'tree', personId: id.ramon!, includeLiving: true, includeMedia: true })
    const people = (await tree(token)).graph.persons
    expect(people.map(p => p.givenNames).sort()).toEqual(['Carmen', 'Elena', 'Josefa', 'Lucía', 'Manuel', 'Ramón'])
    expect(people.find(p => p.id === id.ramon)).toMatchObject({ photoMediaId: media.portrait, photoRegion: FACE })
  })
})

describe('a shared page', () => {
  it('leaves out notes, files, tasks and what is about the living', async () => {
    const { token } = await share({ kind: 'person', personId: id.ramon! })
    const view = await page(token)
    expect(view.person).toMatchObject({ givenNames: 'Ramón', notes: null, photoMediaId: null, photoRegion: null })
    expect(view.media).toEqual([])
    expect(view.names).toMatchObject([{ givenNames: 'Raimundo', note: null }])
    expect(view.families[0]!.children.map(c => c.person.givenNames)).toEqual(['Privado', 'Privado'])

    // Lucía's birth, where Ramón was the godfather, is hers. In his baptism, only the witness goes.
    expect(view.events.map(e => e.type)).toEqual(['baptism', 'death'])
    expect(view.events[0]).toMatchObject({ notes: null, mediaCount: 0, citationCount: 1, place: { name: 'Lalín', latitude: null, longitude: null } })
    expect(view.events[0]!.participants.map(p => p.name).sort()).toEqual(['Josefa Iglesias', 'Ramón Varela'])
    expect(view.citations.map(c => [c.detail, c.notes])).toEqual([['f. 12', null]])

    expect(view).not.toHaveProperty('tasks')
    expect(JSON.stringify(view)).not.toMatch(/Manuel|Elena|Lucía|Secreto|emigró|Revisar|Folio|padrón|Pedir/)
  })

  it('includes notes and files when asked to, but no file about the living', async () => {
    const { token } = await share({ kind: 'person', personId: id.ramon!, includeMedia: true, includeNotes: true })
    const view = await page(token)
    expect(view.person).toMatchObject({ notes: 'Dicen que emigró.', photoMediaId: media.portrait })
    expect(view.names[0]!.note).toBe('En el padrón')
    // The baptism record names its witness, Manuel, and he is in the group photo.
    expect(view.media.map(m => m.id)).toEqual([media.portrait])
    expect(view.media[0]).toMatchObject({ title: 'Foto de Ramón Varela', links: [], url: `/api/shared/${token}/media/${media.portrait}` })
    expect(view.media[0]).not.toHaveProperty('pathname')
  })

  it('includes everything about the living when asked to', async () => {
    const { token } = await share({ kind: 'person', personId: id.manuel!, includeLiving: true, includeMedia: true })
    const view = await page(token)
    expect(view.person.givenNames).toBe('Manuel')
    expect(view.events.map(e => e.type)).toContain('marriage')
    expect(view.media.map(m => m.id).sort()).toEqual([media.group, media.baptism].sort())
  })

  it('needs the living included when it is the page of one of them', async () => {
    for (const personId of [id.manuel!, id.lucia!]) {
      await expect(share({ kind: 'person', personId })).rejects.toMatchObject({ statusCode: 400, data: { code: 'shareLivingPerson' } })
    }
  })

  it('stops working when its person is later flagged as living', async () => {
    const someone = await createPerson(db, personInputSchema.parse({ givenNames: 'Vivo' }))
    const { token } = await share({ kind: 'person', personId: someone.id })
    expect((await page(token)).person.givenNames).toBe('Vivo')
    await updatePerson(db, someone.id, personPatchSchema.parse({ living: true }))
    await expect(getSharedView(db, token, 'es')).rejects.toMatchObject({ statusCode: 404, data: { code: 'shareLinkNotFound' } })
  })
})

describe('files', () => {
  it('are served only if the link shows them', async () => {
    const withFiles = await share({ kind: 'person', personId: id.ramon!, includeMedia: true })
    const without = await share({ kind: 'person', personId: id.ramon! })
    const inTree = await share({ kind: 'tree', personId: id.manuel!, includeMedia: true })
    const get = (token: string, name: string) => getSharedMedia(db, token, media[name]!, 'es', NOW)

    expect((await get(withFiles.token, 'portrait')).id).toBe(media.portrait)
    expect((await get(inTree.token, 'portrait')).id).toBe(media.portrait)
    for (const [token, name] of [[withFiles.token, 'group'], [withFiles.token, 'unrelated'], [without.token, 'portrait'], [inTree.token, 'baptism'], ['0'.repeat(32), 'portrait']] as const) {
      await expect(get(token, name)).rejects.toMatchObject({ statusCode: 404 })
    }
  })
})

// Last: it takes the links of every other test with it.
describe('withdrawing every link', () => {
  it('leaves none working', async () => {
    const made = [await share({ kind: 'tree', personId: id.ramon! }), await share({ kind: 'person', personId: id.josefa! })]
    await deleteAllShareLinks(db)
    expect(await listShareLinks(db, 'es')).toEqual([])
    for (const { token } of made) await expect(getSharedView(db, token, 'es', NOW)).rejects.toMatchObject({ statusCode: 404 })
  })
})
