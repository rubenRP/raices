import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { addRelativeSchema, citationInputSchema, eventInputSchema, mediaInputSchema, personInputSchema, personNameInputSchema, placeInputSchema, repositoryInputSchema, sourceInputSchema, taskInputSchema } from '../../../shared/utils/schemas'
import { createLocalDb } from '../../db/local'
import type { Db } from '../../utils/db'
import { createEvent, listEvents } from '../events'
import { createMedia } from '../media'
import { addName, addRelative, createPerson, getGraph, getPersonDetail, listNames, listPersons } from '../people'
import { createPlace, listPlaces } from '../places'
import { createCitation, createRepository, createSource, listCitationsForPerson, listSources } from '../sources'
import { createTask, listTasks } from '../tasks'
import { exportGedcom, importGedcom } from './index'
import { decodeAnsel, decodeGedcom, GedcomWriter, parseGedcomLines } from './lines'
import { guessSourceKind, parseName, parsePlaceText, readGedcom, splitSurnames } from './read'

const encode = (text: string) => new TextEncoder().encode(text)

describe('GEDCOM lines', () => {
  it('decodes ANSEL, putting each accent after its letter', () => {
    expect(decodeAnsel(new Uint8Array([0x4A, 0x6F, 0x73, 0xE2, 0x65, 0x20, 0x4E, 0x75, 0xE4, 0x6E, 0x65, 0x7A]))).toBe('José Nuñez')
  })

  it('picks the encoding from the BOM, the header or the bytes', () => {
    expect(decodeGedcom(new Uint8Array([0xEF, 0xBB, 0xBF, ...encode('0 HEAD\n1 NOTE José')]))).toBe('0 HEAD\n1 NOTE José')
    expect(decodeGedcom(encode('0 HEAD\n1 NOTE José'))).toBe('0 HEAD\n1 NOTE José')
    expect(decodeGedcom(new Uint8Array([...encode('0 HEAD\n1 CHAR ANSI\n1 NOTE Jos'), 0xE9]))).toBe('0 HEAD\n1 CHAR ANSI\n1 NOTE José')
    expect(decodeGedcom(new Uint8Array([...encode('0 HEAD\n1 CHAR ANSEL\n1 NOTE Jos'), 0xE2, 0x65]))).toBe('0 HEAD\n1 CHAR ANSEL\n1 NOTE José')
  })

  it('folds CONT and CONC and unescapes @@', () => {
    const { records, badLines } = parseGedcomLines('0 @N1@ NOTE Primera\r\n1 CONT segunda\r\n1 CONC  línea\r\n1 CONT a@@b.es\r\nbasura\r\n0 TRLR')
    expect(records[0]).toMatchObject({ xref: '@N1@', tag: 'NOTE', value: 'Primera\nsegunda línea\na@b.es' })
    expect(badLines).toEqual([5])
  })

  it('writes long and multi-line values that read back the same', () => {
    const text = `${'palabra '.repeat(60).trim()}\nsegunda línea con @`
    const out = new GedcomWriter()
    out.raw(0, 'NOTE', '', '@N1@')
    out.text(1, 'NOTE', text)
    const written = out.toString()
    expect(written.split('\r\n').every(line => line.length <= 255)).toBe(true)
    expect(parseGedcomLines(written).records[0]!.children[0]!.value).toBe(text)
  })
})

describe('reading GEDCOM values', () => {
  const name = (value: string, pieces: Record<string, string> = {}) => parseName({
    level: 1,
    tag: 'NAME',
    value,
    children: Object.entries(pieces).map(([tag, v]) => ({ level: 2, tag, value: v, children: [] }))
  })

  it('splits Spanish double surnames', () => {
    expect(name('Manuel /García López/')).toMatchObject({ givenNames: 'Manuel', surname1: 'García', surname2: 'López' })
    expect(name('Pedro /Álvarez/ /Rodríguez/')).toMatchObject({ surname1: 'Álvarez', surname2: 'Rodríguez' })
    expect(name('Ana /García López/', { GIVN: 'Ana', SURN: 'García, López' })).toMatchObject({ givenNames: 'Ana', surname1: 'García', surname2: 'López' })
    expect(name('Josefa /de la Fuente/')).toMatchObject({ surname1: 'de la Fuente', surname2: '' })
    expect(name('/Pérez/ Tomás')).toMatchObject({ givenNames: 'Tomás', surname1: 'Pérez' })
    expect(name('Mary /_____/')).toMatchObject({ givenNames: 'Mary', surname1: '', surname2: '' })
    expect(splitSurnames('García y López')).toEqual(['García', 'López'])
    expect(splitSurnames('Fernández de Córdoba')).toEqual(['Fernández de Córdoba', ''])
  })

  it('reads place hierarchies', () => {
    expect(parsePlaceText('San Andrés de las Puentes, Torre del Bierzo, León, España', 'España'))
      .toEqual({ name: 'San Andrés de las Puentes', municipality: 'Torre del Bierzo', province: 'León', country: 'España' })
    expect(parsePlaceText('Ponferrada, León', 'España')).toEqual({ name: 'Ponferrada', municipality: null, province: 'León', country: 'España' })
    expect(parsePlaceText('Buenos Aires, Argentina', 'España')).toEqual({ name: 'Buenos Aires', municipality: null, province: null, country: 'Argentina' })
    expect(parsePlaceText('Madrid', 'España')).toEqual({ name: 'Madrid', municipality: null, province: null, country: 'España' })
  })

  it('fills in the default country only when the place names none', () => {
    expect(parsePlaceText('Rosario, Santa Fe', 'Argentina')).toEqual({ name: 'Rosario', municipality: 'Santa Fe', province: null, country: 'Argentina' })
    expect(parsePlaceText('Astorga, León, Spain', '')).toEqual({ name: 'Astorga', municipality: null, province: 'León', country: 'España' })
    expect(parsePlaceText('Springfield', '')).toEqual({ name: 'Springfield', municipality: null, province: null, country: '' })
  })

  it('guesses source kinds from titles', () => {
    expect(guessSourceKind('Libro 3 de bautismos de San Andrés')).toBe('parish_register')
    expect(guessSourceKind('Registro Civil de Torre del Bierzo, tomo 18')).toBe('civil_registry')
    expect(guessSourceKind('Padrón municipal de 1930')).toBe('census')
    expect(guessSourceKind('Memorias de un pueblo')).toBe('other')
  })
})

const FOREIGN = `0 HEAD
1 SOUR OTRO_PROGRAMA
1 GEDC
2 VERS 5.5.1
2 FORM LINEAGE-LINKED
1 CHAR UTF-8
0 @I1@ INDI
1 NAME Manuel /García López/
2 GIVN Manuel
2 SURN García López
1 SEX M
1 CHR
2 DATE 2 MAR 1730
2 PLAC San Andrés de las Puentes, Torre del Bierzo, León, España
3 MAP
4 LATI N42.6
4 LONG W6.36
2 SOUR @S1@
3 PAGE f. 45v
3 QUAY 3
3 DATA
4 TEXT En el lugar de San Andrés…
1 OCCU Labrador
1 DEAT
2 DATE en invierno de 1790
2 CAUS fiebres
1 BIRT Y
1 ASSO @I3@
2 RELA Padrino
1 ASSO @I2@
2 RELA Vecina
1 NOTE @N1@
1 FAMC @F1@
1 FAMS @F2@
1 OBJE
2 FILE C:\\fotos\\manuel.jpg
1 _TODO Buscar su testamento
0 @I2@ INDI
1 NAME Josefa /de la Fuente/
1 SEX F
1 FAMS @F2@
0 @I3@ INDI
1 NAME Pedro /Álvarez/ /Rodríguez/
1 SEX M
0 @I4@ INDI
1 NAME Ana /García/
1 SEX F
1 BIRT
2 DATE 1990
1 FAMC @F2@
2 PEDI adopted
1 FAMS @F3@
0 @I5@ INDI
1 NAME Juan /García/
1 SEX M
1 FAMS @F1@
1 FAMC @F3@
0 @F1@ FAM
1 HUSB @I5@
1 CHIL @I1@
0 @F2@ FAM
1 HUSB @I1@
1 WIFE @I2@
1 CHIL @I4@
1 MARR
2 DATE ABT 1755
2 SOUR Libro 2 de casados de San Andrés
1 ENGA
2 DATE 1754
0 @F3@ FAM
1 HUSB @I4@
1 CHIL @I5@
0 @S1@ SOUR
1 TITL Libro 3 de bautismos de San Andrés de las Puentes
1 AUTH Parroquia de San Andrés
1 REPO @R1@
2 CALN 123
0 @R1@ REPO
1 NAME Archivo Diocesano de Astorga
1 EMAIL archivo@@diocesis.es
0 @N1@ NOTE Nota compartida
1 CONT segunda línea
1 CONC  y más
0 @X1@ _CUSTOM
0 TRLR
`

describe('reading a GEDCOM file from another program', () => {
  const plan = readGedcom(FOREIGN, { now: new Date('2026-12-20') })
  const byName = (given: string) => plan.persons.find(p => p.givenNames === given)!

  it('reads people with their names, notes and living status', () => {
    expect(plan.persons).toHaveLength(5)
    expect(byName('Manuel')).toMatchObject({ surname1: 'García', surname2: 'López', sex: 'male', living: false })
    expect(byName('Manuel').notes).toBe('Nota compartida\nsegunda línea y más\n\nVecina: Josefa de la Fuente')
    expect(byName('Josefa')).toMatchObject({ surname1: 'de la Fuente', sex: 'female' })
    expect(byName('Ana').living).toBe(true)
  })

  it('writes the notes it adds in the importing user\'s language', () => {
    const english = readGedcom(FOREIGN, { now: new Date('2026-12-20'), locale: 'en' })
    const manuel = english.persons.find(p => p.givenNames === 'Manuel')!.id
    const death = english.events.find(e => e.type === 'death' && english.eventParticipants.some(p => p.eventId === e.id && p.personId === manuel))!
    expect(death.notes).toBe('Date in the file: en invierno de 1790\n\nCause: fiebres')
    expect(english.events.some(e => e.value === 'Engagement')).toBe(true)
  })

  it('reads events, keeping what does not fit in the notes', () => {
    const manuel = byName('Manuel').id
    const own = plan.events.filter(e => plan.eventParticipants.some(p => p.eventId === e.id && p.personId === manuel && p.role === 'principal'))
    // The engagement is a couple event GEDCOM writes on the family; Raíces keeps it on both partners.
    expect(own.map(e => e.type).sort()).toEqual(['baptism', 'death', 'occupation', 'other'])
    const death = own.find(e => e.type === 'death')!
    expect(death.date).toBeNull()
    expect(death.notes).toBe('Fecha en el archivo: en invierno de 1790\n\nCausa: fiebres')
    expect(own.find(e => e.type === 'occupation')!.value).toBe('Labrador')
    const baptism = own.find(e => e.type === 'baptism')!
    expect(baptism.date).toEqual({ qualifier: 'exact', start: { year: 1730, month: 3, day: 2 } })
    expect(plan.places.find(p => p.key === baptism.placeKey)).toMatchObject({ name: 'San Andrés de las Puentes', municipality: 'Torre del Bierzo', province: 'León', latitude: 42.6, longitude: -6.36 })
  })

  it('turns associations into participants of the right event', () => {
    const baptism = plan.events.find(e => e.type === 'baptism')!
    const godfather = plan.eventParticipants.find(p => p.eventId === baptism.id && p.role === 'godparent')
    expect(godfather?.personId).toBe(byName('Pedro').id)
  })

  it('reads sources, repositories and citations', () => {
    const source = plan.sources.find(s => s.title.startsWith('Libro 3'))!
    expect(source).toMatchObject({ kind: 'parish_register', author: 'Parroquia de San Andrés', callNumber: '123', repositoryId: plan.repositories[0]!.id })
    expect(plan.repositories[0]).toMatchObject({ name: 'Archivo Diocesano de Astorga', email: 'archivo@diocesis.es' })
    expect(plan.citations.find(c => c.sourceId === source.id)).toMatchObject({ detail: 'f. 45v', quality: 'primary', transcription: 'En el lugar de San Andrés…' })
    const inline = plan.sources.find(s => s.title === 'Libro 2 de casados de San Andrés')!
    expect(inline.kind).toBe('parish_register')
    expect(plan.citations.find(c => c.sourceId === inline.id)?.eventId).toBe(plan.events.find(e => e.type === 'marriage')!.id)
  })

  it('reads families, adoption, couple events and refuses cycles', () => {
    const couple = plan.families.find(f => f.partner1Id === byName('Manuel').id)!
    expect(couple).toMatchObject({ partner2Id: byName('Josefa').id, kind: 'marriage' })
    expect(plan.familyChildren.find(c => c.familyId === couple.id)).toMatchObject({ childId: byName('Ana').id, relation: 'adopted' })
    expect(plan.events.find(e => e.type === 'marriage')).toMatchObject({ familyId: couple.id, date: { qualifier: 'about', start: { year: 1755 } } })
    const engagement = plan.events.find(e => e.value === 'Compromiso')!
    expect(engagement).toMatchObject({ type: 'other', familyId: null })
    expect(plan.eventParticipants.filter(p => p.eventId === engagement.id).map(p => p.personId).sort()).toEqual([byName('Manuel').id, byName('Josefa').id].sort())
    // Ana cannot be Juan's parent: Juan is her grandfather.
    const anaFamily = plan.families.find(f => f.partner1Id === byName('Ana').id)!
    expect(plan.familyChildren.filter(c => c.familyId === anaFamily.id)).toEqual([])
  })

  it('reads tasks and media references, and warns about the rest', () => {
    expect(plan.researchTasks).toMatchObject([{ title: 'Buscar su testamento', personId: byName('Manuel').id }])
    expect(plan.mediaRefs).toEqual([{ file: 'C:\\fotos\\manuel.jpg', target: { personId: byName('Manuel').id } }])
    expect(plan.warnings).toEqual(expect.arrayContaining([
      { code: 'recordsSkipped', params: { tag: '_CUSTOM' }, count: 1 },
      { code: 'cyclicLinks', params: {}, count: 1 },
      { code: 'unparsedDates', params: {}, count: 1 },
      { code: 'relationsWithoutEvent', params: {}, count: 1 }
    ]))
  })

  it('refuses files that are not GEDCOM', () => {
    expect(() => readGedcom('nombre,apellido\nManuel,García')).toThrow(/GEDCOM/)
  })
})

describe('exporting and importing through the database', () => {
  let source: Db
  let target: Db
  let gedcom: string

  beforeAll(async () => {
    [source, target] = await Promise.all([createLocalDb(), createLocalDb()])
    const db = source
    const person = (input: Parameters<typeof personInputSchema.parse>[0]) => createPerson(db, personInputSchema.parse(input))

    const place = await createPlace(db, placeInputSchema.parse({ name: 'San Andrés de las Puentes', municipality: 'Torre del Bierzo', province: 'León', latitude: 42.6123, longitude: -6.3654 }))
    const manuel = await person({ givenNames: 'Manuel', surname1: 'García', surname2: 'López', sex: 'male', notes: 'Labrador de San Andrés' })
    await addName(db, manuel.id, personNameInputSchema.parse({ kind: 'religious', givenNames: 'Manuel Antonio', surname1: 'García' }))
    const pedro = await person({ givenNames: 'Pedro', surname1: 'Álvarez', sex: 'male' })
    const baptism = await createEvent(db, eventInputSchema.parse({
      type: 'baptism',
      date: { qualifier: 'exact', start: { year: 1730, month: 3, day: 2 } },
      placeId: place.id,
      participants: [{ personId: manuel.id }, { personId: pedro.id, role: 'godparent', note: 'tío materno' }]
    }))
    await createEvent(db, eventInputSchema.parse({ type: 'occupation', value: 'Labrador', participants: [{ personId: manuel.id }] }))
    await createEvent(db, eventInputSchema.parse({ type: 'burial', date: { qualifier: 'between', start: { year: 1790 }, end: { year: 1795 } }, participants: [{ personId: manuel.id }] }))
    const archive = await createRepository(db, repositoryInputSchema.parse({ name: 'Archivo Diocesano de Astorga', email: 'archivo@diocesis.es' }))
    const book = await createSource(db, sourceInputSchema.parse({ title: 'Libro 3 de bautismos', kind: 'parish_register', repositoryId: archive.id, callNumber: 'L-3' }))
    await createCitation(db, citationInputSchema.parse({ sourceId: book.id, eventId: baptism.id, detail: 'f. 45v', quality: 'primary', transcription: 'En el lugar de San Andrés…' }), 'es')

    const josefa = await addRelative(db, manuel.id, addRelativeSchema.parse({ kind: 'partner', newPerson: { givenNames: 'Josefa', surname1: 'de la Fuente', sex: 'female' } }))
    await createEvent(db, eventInputSchema.parse({ type: 'marriage', familyId: josefa.familyId, date: { qualifier: 'about', start: { year: 1755 } }, participants: [{ personId: pedro.id, role: 'witness' }] }))
    await createEvent(db, eventInputSchema.parse({ type: 'census', date: { qualifier: 'exact', start: { year: 1752 } }, participants: [{ personId: manuel.id }, { personId: josefa.relativeId }] }))
    await addRelative(db, manuel.id, addRelativeSchema.parse({ kind: 'child', familyId: josefa.familyId, childRelation: 'adopted', newPerson: { givenNames: 'Ana', surname1: 'García', surname2: 'de la Fuente', sex: 'female', living: true, notes: 'Dato privado' } }))
    await createTask(db, taskInputSchema.parse({ title: 'Buscar su testamento', personId: manuel.id }))
    await createTask(db, taskInputSchema.parse({ title: 'Tarea cerrada', personId: manuel.id, status: 'done' }))
    await createMedia(db, mediaInputSchema.parse({ pathname: `media/${'a'.repeat(64)}.jpg`, contentType: 'image/jpeg', size: 10, title: 'Partida de bautismo', links: [{ eventId: baptism.id }] }), 'es')

    gedcom = await exportGedcom(db, { includeLiving: true, locale: 'es', now: new Date('2026-12-20') })
  }, 60_000)

  it('writes a standard header and the data', () => {
    expect(gedcom.startsWith('0 HEAD\r\n1 SOUR RAICES\r\n')).toBe(true)
    expect(gedcom).toContain('1 CHAR UTF-8')
    expect(gedcom).toContain('1 NAME Manuel /García López/\r\n2 GIVN Manuel\r\n2 SURN García, López')
    expect(gedcom).toContain('2 PLAC San Andrés de las Puentes, Torre del Bierzo, León, España\r\n3 MAP\r\n4 LATI N42.6123\r\n4 LONG W6.3654')
    expect(gedcom).toContain('2 RELA Padrino (Bautismo)')
    expect(gedcom).toContain('1 EMAIL archivo@@diocesis.es')
    expect(gedcom).toContain('1 _TODO Buscar su testamento')
    expect(gedcom).not.toContain('Tarea cerrada')
    expect(gedcom).toContain(`1 FILE media/${'a'.repeat(64)}.jpg`)
    expect(gedcom.trimEnd().endsWith('0 TRLR')).toBe(true)
  })

  it('redacts living people unless asked not to', async () => {
    const redacted = await exportGedcom(source, { includeLiving: false, locale: 'es' })
    expect(redacted).toContain('1 NAME Privado //\r\n1 SEX F\r\n1 RESN privacy\r\n1 FAMC')
    expect(redacted).not.toContain('Ana')
    expect(redacted).not.toContain('Dato privado')
    expect(redacted).toContain('1 NAME Manuel /García López/')
    expect(gedcom).toContain('Dato privado')
  })

  it('writes its own words in the exporting user\'s language, and reads them back', async () => {
    const english = await exportGedcom(source, { includeLiving: false, locale: 'en' })
    expect(english).toContain('1 LANG English')
    expect(english).toContain('2 RELA Godfather (Baptism)')
    expect(english).toContain('2 RELA Witness (Marriage)')
    expect(english).toContain('1 NAME Private //')
    const plan = readGedcom(english, { locale: 'en' })
    const pedro = plan.persons.find(p => p.givenNames === 'Pedro')!
    const baptism = plan.events.find(e => e.type === 'baptism')!
    expect(plan.eventParticipants).toContainEqual(expect.objectContaining({ eventId: baptism.id, personId: pedro.id, role: 'godparent' }))
  })

  it('reports a dry run without writing anything', async () => {
    const summary = await importGedcom(target, encode(gedcom), { dryRun: true, locale: 'es' })
    expect(summary).toMatchObject({ persons: 4, living: 1, families: 1, sources: 1, repositories: 1, citations: 1, newPlaces: 1, tasks: 1, mediaLinks: 0 })
    expect(summary.warnings).toEqual([{ code: 'mediaNotImported', params: {}, count: 1 }])
    expect(await listPersons(target)).toEqual([])
  })

  it('imports its own export back', async () => {
    const summary = await importGedcom(target, encode(gedcom), { dryRun: false, locale: 'es' })
    expect(summary.persons).toBe(4)

    const people = await listPersons(target)
    const manuel = people.find(p => p.givenNames === 'Manuel')!
    expect(manuel).toMatchObject({ surname1: 'García', surname2: 'López', sex: 'male', occupation: 'Labrador' })
    expect(manuel.birth).toEqual({ type: 'baptism', date: { qualifier: 'exact', start: { year: 1730, month: 3, day: 2 } }, placeName: 'San Andrés de las Puentes' })
    expect(manuel.death?.date).toEqual({ qualifier: 'between', start: { year: 1790 }, end: { year: 1795 } })
    expect(await listNames(target, manuel.id)).toMatchObject([{ kind: 'religious', givenNames: 'Manuel Antonio', surname1: 'García' }])

    const detail = await getPersonDetail(target, manuel.id, 'es')
    expect(detail.person.notes).toBe('Labrador de San Andrés')
    expect(detail.families[0]?.partner2?.givenNames).toBe('Josefa')
    expect(detail.families[0]?.kind).toBe('marriage')
    expect(detail.families[0]?.children[0]).toMatchObject({ relation: 'adopted', person: { givenNames: 'Ana', surname2: 'de la Fuente', living: true } })

    const events = await listEvents(target, { personId: manuel.id })
    const baptism = events.find(e => e.type === 'baptism')!
    expect(baptism.participants.find(p => p.role === 'godparent')).toMatchObject({ name: 'Pedro Álvarez', note: 'tío materno' })
    expect(baptism.place).toMatchObject({ municipality: 'Torre del Bierzo', province: 'León', latitude: 42.6123, longitude: -6.3654 })
    const [marriage] = await listEvents(target, { familyIds: [detail.families[0]!.id] })
    expect(marriage).toMatchObject({ type: 'marriage', date: { qualifier: 'about', start: { year: 1755 } } })
    expect(marriage!.participants).toMatchObject([{ role: 'witness', name: 'Pedro Álvarez' }])

    // The census both partners share is written once, on their family, and read back shared.
    expect(gedcom.match(/^1 CENS/gm)).toHaveLength(1)
    const census = events.filter(e => e.type === 'census')
    expect(census).toHaveLength(1)
    expect(census[0]!.participants.map(p => p.name).sort()).toEqual(['Josefa de la Fuente', 'Manuel García López'])

    const citations = await listCitationsForPerson(target, manuel.id, 'es')
    expect(citations).toMatchObject([{ detail: 'f. 45v', quality: 'primary', transcription: 'En el lugar de San Andrés…' }])
    expect(await listSources(target)).toMatchObject([{ title: 'Libro 3 de bautismos', kind: 'parish_register', callNumber: 'L-3', repositoryName: 'Archivo Diocesano de Astorga' }])
    expect(await listTasks(target, { personId: manuel.id })).toMatchObject([{ title: 'Buscar su testamento', status: 'todo' }])
  })

  it('reuses places already saved and links files already stored', async () => {
    const before = (await listPlaces(source)).length
    const summary = await importGedcom(source, encode(gedcom), { dryRun: false, locale: 'es' })
    expect(summary).toMatchObject({ newPlaces: 0, reusedPlaces: 1, mediaLinks: 1, warnings: [] })
    expect(await listPlaces(source)).toHaveLength(before)
    expect((await getGraph(source)).persons).toHaveLength(8)
  })
})

describe('the example family (examples/varela-family.ged)', () => {
  let db: Db
  let summary: Awaited<ReturnType<typeof importGedcom>>

  beforeAll(async () => {
    db = await createLocalDb()
    const bytes = new Uint8Array(readFileSync(new URL('../../../examples/varela-family.ged', import.meta.url)))
    summary = await importGedcom(db, bytes, { dryRun: false, locale: 'en' })
  }, 30_000)

  it('imports in full, without warnings', () => {
    expect(summary).toEqual({
      persons: 20,
      living: 1,
      families: 7,
      events: 59,
      sources: 7,
      repositories: 4,
      citations: 14,
      newPlaces: 7,
      reusedPlaces: 0,
      tasks: 2,
      mediaLinks: 0,
      warnings: []
    })
  })

  it('keeps what it shows off: godparents, witnesses, fuzzy dates, names and places', async () => {
    const people = await listPersons(db)
    const find = (givenNames: string, surname2: string) => people.find(p => p.givenNames === givenNames && p.surname2 === surname2)!
    const manuel = find('Manuel', 'Fernández')

    const baptism = (await listEvents(db, { personId: manuel.id })).find(e => e.type === 'baptism')!
    expect(baptism.participants.find(p => p.role === 'godparent')).toMatchObject({ name: 'Antonio Fernández Castro' })
    expect(baptism.place).toMatchObject({ name: 'Bermés', municipality: 'Lalín', province: 'Pontevedra' })
    expect((await listCitationsForPerson(db, manuel.id, 'en'))[0]).toMatchObject({ detail: 'folio 23v, entry 4', quality: 'primary' })

    // Two marriages; Antonio witnessed the first.
    const detail = await getPersonDetail(db, manuel.id, 'en')
    expect(detail.families).toHaveLength(2)
    const marriages = (await listEvents(db, { familyIds: detail.families.map(f => f.id) })).filter(e => e.type === 'marriage')
    expect(marriages.map(m => m.participants.filter(p => p.role === 'witness').map(p => p.name))).toEqual([['Antonio Fernández Castro'], []])

    expect(find('José', 'Otero').birth?.date).toMatchObject({ qualifier: 'about', start: { year: 1785 } })
    expect(find('José', 'Iglesias')).toMatchObject({ nickname: 'Pepe' })
    expect(await listNames(db, find('Luis', 'Seoane').id)).toMatchObject([{ kind: 'alias', givenNames: 'Lois' }])
    expect(people.filter(p => p.living).map(p => p.givenNames)).toEqual(['Marta'])

    const tomas = await getPersonDetail(db, find('Tomás', 'Castro').id, 'en')
    expect(tomas.parentFamilies).toMatchObject([{ relation: 'foster' }])

    const places = await listPlaces(db)
    expect(places.find(p => p.name === 'Bermés')).toMatchObject({ country: 'España', latitude: 42.719, longitude: -8.1381 })
    expect(places.find(p => p.name === 'Buenos Aires')).toMatchObject({ country: 'Argentina', latitude: -34.6037, longitude: -58.3816 })
  })

  it('leaves the living person out of an export unless asked', async () => {
    const redacted = await exportGedcom(db, { includeLiving: false, locale: 'en' })
    expect(redacted).not.toContain('Marta')
    expect(redacted).toContain('1 NAME Private //')
    expect(await exportGedcom(db, { includeLiving: true, locale: 'en' })).toContain('1 NAME Marta /López Castro/')
  })
})
