import { beforeAll, describe, expect, it } from 'vitest'
import { addRelativeSchema, citationInputSchema, eventInputSchema, mediaInputSchema, personInputSchema, placeImportSchema, placeInputSchema, sourceInputSchema, taskInputSchema } from '../../shared/utils/schemas'
import { createLocalDb } from '../db/local'
import { getCompleteness, restoreCheck, skipCheck } from './completeness'
import type { Db } from '../utils/db'
import { createEvent, listEvents } from './events'
import { createMedia } from './media'
import { addRelative, createPerson, deletePerson, getGraph, getPersonDetail, listPersons, setChild } from './people'
import { createPlace, getDefaultCountry, getSettings, getStats, importPlace, updateSettings } from './places'
import { createCitation, createSource, listCitationsForPerson } from './sources'
import { createTask, updateTask } from './tasks'

let db: Db

beforeAll(async () => {
  db = await createLocalDb()
}, 30_000)

const person = (input: Parameters<typeof personInputSchema.parse>[0]) => createPerson(db, personInputSchema.parse(input))
const relative = (id: string, input: Parameters<typeof addRelativeSchema.parse>[0]) => addRelative(db, id, addRelativeSchema.parse(input))

describe('people and families', () => {
  it('adds parents into one family and a sibling through it', async () => {
    const me = await person({ givenNames: 'Luis', surname1: 'Varela', sex: 'male' })
    const father = await relative(me.id, { kind: 'father', newPerson: { givenNames: 'Manuel', surname1: 'Varela' } })
    const mother = await relative(me.id, { kind: 'mother', newPerson: { givenNames: 'Josefa', surname1: 'Iglesias' } })
    expect(mother.familyId).toBe(father.familyId)

    const sister = await relative(father.relativeId, { kind: 'child', familyId: father.familyId, newPerson: { givenNames: 'Elena', surname1: 'Varela', sex: 'female' } })
    expect(sister.familyId).toBe(father.familyId)

    const detail = await getPersonDetail(db, me.id, 'es')
    expect(detail.parentFamilies).toHaveLength(1)
    const parents = detail.parentFamilies[0]!
    expect(parents.partner1?.givenNames).toBe('Manuel')
    expect(parents.partner1?.sex).toBe('male')
    expect(parents.partner2?.givenNames).toBe('Josefa')
    expect(parents.children.map(c => c.person.givenNames).sort()).toEqual(['Elena', 'Luis'])
  })

  it('keeps adoptive parents in a separate family', async () => {
    const child = await person({ givenNames: 'Pedro' })
    const bio = await relative(child.id, { kind: 'father', newPerson: { givenNames: 'Bio' } })
    const adoptive = await relative(child.id, { kind: 'father', childRelation: 'adopted', newPerson: { givenNames: 'Adoptivo' } })
    expect(adoptive.familyId).not.toBe(bio.familyId)
    const detail = await getPersonDetail(db, child.id, 'es')
    expect(detail.parentFamilies.map(f => f.relation).sort()).toEqual(['adopted', 'biological'])
  })

  it('supports several partners with their own children', async () => {
    const widower = await person({ givenNames: 'Tomás', sex: 'male' })
    const first = await relative(widower.id, { kind: 'partner', newPerson: { givenNames: 'Primera', sex: 'female' } })
    const second = await relative(widower.id, { kind: 'partner', newPerson: { givenNames: 'Segunda', sex: 'female' } })
    await relative(widower.id, { kind: 'child', familyId: first.familyId, newPerson: { givenNames: 'Hijo1' } })
    await relative(widower.id, { kind: 'child', familyId: second.familyId, newPerson: { givenNames: 'Hijo2' } })
    const detail = await getPersonDetail(db, widower.id, 'es')
    expect(detail.families).toHaveLength(2)
    expect(detail.families.map(f => f.children.map(c => c.person.givenNames))).toEqual([['Hijo1'], ['Hijo2']])
  })

  it('refuses links that create cycles', async () => {
    const grandpa = await person({ givenNames: 'Abuelo' })
    const dad = await relative(grandpa.id, { kind: 'child', newPerson: { givenNames: 'Padre' } })
    await expect(relative(dad.relativeId, { kind: 'child', existingPersonId: grandpa.id })).rejects.toMatchObject({ statusCode: 400, data: { code: 'ancestorCycle' } })
    await expect(setChild(db, dad.familyId, grandpa.id)).rejects.toThrow()
  })

  it('deletes a person and empty families', async () => {
    const lonely = await person({ givenNames: 'Solo' })
    const link = await relative(lonely.id, { kind: 'partner', newPerson: { givenNames: 'Pareja' } })
    await deletePerson(db, lonely.id)
    await deletePerson(db, link.relativeId)
    const graph = await getGraph(db)
    expect(graph.families.find(f => f.id === link.familyId)).toBeUndefined()
  })
})

describe('events, sources and summaries', () => {
  it('summarizes birth, death and occupation from events', async () => {
    const place = await createPlace(db, placeInputSchema.parse({ name: 'San Andrés de las Puentes', municipality: 'Torre del Bierzo' }))
    const p = await person({ givenNames: 'Manuel', surname1: 'García' })
    await createEvent(db, eventInputSchema.parse({ type: 'baptism', date: { qualifier: 'exact', start: { year: 1730, month: 3, day: 2 } }, placeId: place.id, participants: [{ personId: p.id }] }))
    await createEvent(db, eventInputSchema.parse({ type: 'burial', date: { qualifier: 'about', start: { year: 1790 } }, participants: [{ personId: p.id }] }))
    await createEvent(db, eventInputSchema.parse({ type: 'occupation', value: 'Labrador', date: { qualifier: 'exact', start: { year: 1752 } }, participants: [{ personId: p.id }] }))

    const summary = (await listPersons(db)).find(s => s.id === p.id)!
    expect(summary.birth).toEqual({ type: 'baptism', date: { qualifier: 'exact', start: { year: 1730, month: 3, day: 2 } }, placeName: 'San Andrés de las Puentes' })
    expect(summary.death?.type).toBe('burial')
    expect(summary.occupation).toBe('Labrador')

    const timeline = await listEvents(db, { personId: p.id })
    expect(timeline.map(e => e.type)).toEqual(['baptism', 'occupation', 'burial'])
  })

  it('includes godparents and family events in a person timeline', async () => {
    const husband = await person({ givenNames: 'Juan', sex: 'male' })
    const wife = await relative(husband.id, { kind: 'partner', newPerson: { givenNames: 'Juana', sex: 'female' } })
    const godfather = await person({ givenNames: 'Padrino' })
    const marriage = await createEvent(db, eventInputSchema.parse({ type: 'marriage', familyId: wife.familyId, date: { qualifier: 'exact', start: { year: 1760 } }, participants: [{ personId: godfather.id, role: 'witness' }] }))

    const wifeDetail = await getPersonDetail(db, wife.relativeId, 'es')
    expect(wifeDetail.events.map(e => e.id)).toContain(marriage.id)
    const witnessDetail = await getPersonDetail(db, godfather.id, 'es')
    expect(witnessDetail.events[0]?.participants[0]?.role).toBe('witness')

    const source = await createSource(db, sourceInputSchema.parse({ title: 'Libro 2 de matrimonios', kind: 'parish_register' }))
    await createCitation(db, citationInputSchema.parse({ sourceId: source.id, eventId: marriage.id, detail: 'f. 12v', quality: 'primary' }), 'es')
    const citations = await listCitationsForPerson(db, husband.id, 'es')
    expect(citations).toHaveLength(1)
    expect(citations[0]?.targetLabel).toBe('Matrimonio')
  })

  it('marks tasks done and reopens them', async () => {
    const task = await createTask(db, taskInputSchema.parse({ title: 'Pedir certificado literal' }))
    expect(task.completedAt).toBeNull()
    const done = await updateTask(db, task.id, { status: 'done' })
    expect(done.completedAt).not.toBeNull()
    const reopened = await updateTask(db, task.id, { status: 'todo' })
    expect(reopened.completedAt).toBeNull()
  })

  it('computes stats', async () => {
    const stats = await getStats(db)
    expect(stats.persons).toBeGreaterThan(5)
    expect(stats.earliestYear).toBe(1730)
    expect(stats.openTasks).toBe(1)
  })
})

describe('importing places from the map', () => {
  const suggestion = (input: Partial<Parameters<typeof placeImportSchema.parse>[0]> = {}) => placeImportSchema.parse({
    ref: 'cartociudad:poblacion:700006283',
    name: 'Santa Marina de Torre',
    municipality: 'Torre del Bierzo',
    province: 'León',
    country: 'España',
    latitude: null,
    longitude: null,
    ...input
  })

  it('creates the place with the coordinates resolved from the provider', async () => {
    const refs: string[] = []
    const place = await importPlace(db, suggestion(), 'es', async (ref) => {
      refs.push(ref)
      return { latitude: 42.5866, longitude: -6.337 }
    })
    expect(refs).toEqual(['cartociudad:poblacion:700006283'])
    expect(place).toMatchObject({ name: 'Santa Marina de Torre', municipality: 'Torre del Bierzo', province: 'León', latitude: 42.5866, longitude: -6.337 })
  })

  it('reuses a place saved by hand and fills in what it lacked', async () => {
    const manual = await createPlace(db, placeInputSchema.parse({ name: 'Villar de las Traviesas' }))
    const place = await importPlace(db, suggestion({ ref: 'cartociudad:poblacion:1', name: 'Villar de las Traviesas', latitude: 42.6, longitude: -6.4 }), 'es', async () => null)
    expect(place.id).toBe(manual.id)
    expect(place).toMatchObject({ municipality: 'Torre del Bierzo', province: 'León', latitude: 42.6, longitude: -6.4 })
  })

  it('does not look coordinates up again for a complete place', async () => {
    const first = await importPlace(db, suggestion({ ref: 'photon:R1', name: 'Rosario', municipality: null, province: 'Santa Fe', country: 'Argentina', latitude: -32.96, longitude: -60.66 }), 'es', async () => null)
    const again = await importPlace(db, suggestion({ ref: 'photon:R1', name: 'Rosario', municipality: null, province: 'Santa Fe', country: 'Argentina', latitude: -32.96, longitude: -60.66 }), 'es', async () => {
      throw new Error('should not resolve')
    })
    expect(again.id).toBe(first.id)
  })

  it('reads a blank country as the default country', async () => {
    const abroad = (name: string) => suggestion({ ref: `photon:R${name.length}`, name, municipality: null, province: 'Santa Fe', country: 'Argentina', latitude: -31, longitude: -61 })
    const inSpain = await createPlace(db, placeInputSchema.parse({ name: 'Esperanza', country: '' }))
    expect((await importPlace(db, abroad('Esperanza'), 'es', async () => null)).id).not.toBe(inSpain.id)
    try {
      await updateSettings(db, { defaultCountry: 'Argentina' })
      const inArgentina = await createPlace(db, placeInputSchema.parse({ name: 'Rafaela', country: '' }))
      expect((await importPlace(db, abroad('Rafaela'), 'es', async () => null)).id).toBe(inArgentina.id)
    } finally {
      await updateSettings(db, { defaultCountry: null })
    }
  })
})

describe('settings', () => {
  it('leaves the default country to the language until it is set', async () => {
    expect((await getSettings(db)).defaultCountry).toBeNull()
    expect(await getDefaultCountry(db, 'es')).toBe('España')
    expect(await getDefaultCountry(db, 'en')).toBe('')
    try {
      expect(await updateSettings(db, { defaultCountry: 'Argentina' })).toMatchObject({ defaultCountry: 'Argentina' })
      expect(await getDefaultCountry(db, 'en')).toBe('Argentina')
      await updateSettings(db, { defaultCountry: '' })
      expect(await getDefaultCountry(db, 'es')).toBe('')
    } finally {
      await updateSettings(db, { defaultCountry: null })
    }
  })
})

describe('completeness', () => {
  const entry = async (personId: string) => (await getCompleteness(db, 'es')).persons.find(p => p.person.id === personId)

  it('counts a citation on a union or a direct one as a source', async () => {
    const husband = await person({ givenNames: 'Ramiro', sex: 'male' })
    const wife = await relative(husband.id, { kind: 'partner', newPerson: { givenNames: 'Elvira', sex: 'female' } })
    const loner = await person({ givenNames: 'Sin citas' })
    const cited = await person({ givenNames: 'Citado' })
    const marriage = await createEvent(db, eventInputSchema.parse({ type: 'marriage', familyId: wife.familyId, participants: [] }))
    const source = await createSource(db, sourceInputSchema.parse({ title: 'Libro 4 de matrimonios', kind: 'parish_register' }))
    await createCitation(db, citationInputSchema.parse({ sourceId: source.id, eventId: marriage.id }), 'es')
    await createCitation(db, citationInputSchema.parse({ sourceId: source.id, personId: cited.id }), 'es')

    expect((await entry(husband.id))?.pending).not.toContain('source')
    expect((await entry(wife.relativeId))?.pending).not.toContain('source')
    expect((await entry(cited.id))?.pending).not.toContain('source')
    expect((await entry(loner.id))?.pending).toContain('source')
  })

  it('skips a check, leaves it out of the total and restores it', async () => {
    const p = await person({ givenNames: 'Olvidada', sex: 'female' })
    const before = await getCompleteness(db, 'es')
    await skipCheck(db, p.id, 'father')
    await skipCheck(db, p.id, 'father')
    const after = await getCompleteness(db, 'es')
    expect(after.total).toBe(before.total - 1)
    expect((await entry(p.id))?.pending).not.toContain('father')
    expect(after.skipped).toContainEqual(expect.objectContaining({ check: 'father', person: expect.objectContaining({ id: p.id }) }))

    await restoreCheck(db, p.id, 'father')
    expect((await entry(p.id))?.pending).toContain('father')
    expect((await getCompleteness(db, 'es')).total).toBe(before.total)
  })

  it('refuses to skip a check of an unknown person', async () => {
    await expect(skipCheck(db, '00000000-0000-4000-8000-000000000000', 'birth')).rejects.toMatchObject({ statusCode: 404 })
  })

  it('forgets skipped checks of deleted people', async () => {
    const p = await person({ givenNames: 'Borrable' })
    await skipCheck(db, p.id, 'birth')
    await deletePerson(db, p.id)
    expect((await getCompleteness(db, 'es')).skipped.some(s => s.person.id === p.id)).toBe(false)
  })
})

describe('media', () => {
  it('links an already uploaded file instead of duplicating it', async () => {
    const a = await person({ givenNames: 'Rosa', surname1: 'Media' })
    const b = await person({ givenNames: 'Tomás', surname1: 'Media' })
    const pathname = `media/${'c'.repeat(64)}.jpg`
    const input = (personId: string, title: string) => mediaInputSchema.parse({
      pathname, contentType: 'image/jpeg', size: 10, title, links: [{ personId }]
    })
    const first = await createMedia(db, input(a.id, 'Retrato'), 'es')
    const second = await createMedia(db, input(b.id, 'Otro título'), 'es')
    expect(first.duplicate).toBe(false)
    expect(second.duplicate).toBe(true)
    expect(second.id).toBe(first.id)
    expect(second.title).toBe('Retrato')
    expect(second.links.map(l => l.personId).sort()).toEqual([a.id, b.id].sort())
  })

  it('only accepts content-hash pathnames', () => {
    const base = { contentType: 'image/jpeg', size: 1 }
    expect(mediaInputSchema.safeParse({ ...base, pathname: 'media/123/foto.jpg' }).success).toBe(false)
    expect(mediaInputSchema.safeParse({ ...base, pathname: `media/${'d'.repeat(64)}.jpg` }).success).toBe(true)
  })
})
