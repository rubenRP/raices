/**
 * Reads a GEDCOM file (5.5, 5.5.1, and the common parts of 7.0) into rows ready to insert, with
 * their ids already assigned. Pure: places and media are matched against the database later.
 *
 * Whatever has no place in Raíces is either folded into notes (ages, causes of death, addresses,
 * dates that cannot be parsed, associations without an event) or reported as a warning. Text the
 * import writes itself (note prefixes, titles of «Otro» events) is in the importing user's language;
 * words in the file are recognised in Spanish and English.
 */
import {
  FAMILY_EVENT_TYPES,
  type ChildRelation,
  type CitationQuality,
  type EventType,
  type NameKind,
  type ParticipantRole,
  type Sex,
  type SourceKind
} from '../../../shared/constants/domain'
import type { GedcomWarning, GedcomWarningCode } from '../../../shared/types/api'
import { fuzzyDateSortKey, fuzzyDateYear, parseGedcomDate, type FuzzyDate } from '../../../shared/utils/dates'
import { enumLabel, enumLabelsInAllLocales } from '../../../shared/utils/labels'
import { mayBeLiving } from '../../../shared/utils/living'
import type { Locale } from '../../../shared/utils/locale'
import { displayName, foldText } from '../../../shared/utils/names'
import { resolveDefaultCountry } from '../../../shared/utils/places'
import type * as schema from '../../db/schema'
import { appError } from '../../utils/errors'
import { child, childValue, children, isPointer, parseGedcomLines, type GedcomNode } from './lines'

type Row<T extends { $inferInsert: object }> = T['$inferInsert'] & { id: string }

export interface PlaceDraft {
  key: string
  name: string
  municipality: string | null
  province: string | null
  country: string
  latitude: number | null
  longitude: number | null
}

export interface MediaTarget {
  personId?: string
  eventId?: string
  familyId?: string
  sourceId?: string
  citationId?: string
}

export interface ImportPlan {
  persons: Array<Row<typeof schema.persons>>
  personNames: Array<Row<typeof schema.personNames>>
  families: Array<Row<typeof schema.families>>
  familyChildren: Array<typeof schema.familyChildren.$inferInsert>
  events: Array<Row<typeof schema.events> & { placeKey: string | null }>
  eventParticipants: Array<Row<typeof schema.eventParticipants>>
  repositories: Array<Row<typeof schema.repositories>>
  sources: Array<Row<typeof schema.sources>>
  citations: Array<Row<typeof schema.citations>>
  researchTasks: Array<Row<typeof schema.researchTasks>>
  places: PlaceDraft[]
  /** OBJE file references; only files already stored in Raíces can be linked. */
  mediaRefs: Array<{ file: string, target: MediaTarget }>
  warnings: GedcomWarning[]
}

export interface ReadOptions {
  newId?: () => string
  now?: Date
  /** Language of the text the import writes itself. Spanish by default. */
  locale?: Locale
  /** Country of places written without one (see `resolveDefaultCountry`). */
  defaultCountry?: string
}

// ---------------------------------------------------------------------------------------------
// Vocabulary

/** Event tags with a Raíces type of their own. */
const EVENT_BY_TAG: Record<string, EventType> = {
  BIRT: 'birth',
  CHR: 'baptism',
  BAPM: 'baptism',
  CHRA: 'baptism',
  CONF: 'confirmation',
  MARB: 'marriage_banns',
  MARR: 'marriage',
  DIV: 'divorce',
  DEAT: 'death',
  BURI: 'burial',
  OCCU: 'occupation',
  RESI: 'residence',
  EDUC: 'education',
  EMIG: 'emigration',
  CENS: 'census',
  WILL: 'will',
  // Ancestry and Family Tree Maker
  _MILT: 'military'
}

/** Other event and attribute tags, kept as «Otro» events with this title. */
const OTHER_BY_TAG: Record<string, Record<Locale, string>> = {
  CREM: { es: 'Cremación', en: 'Cremation' },
  ADOP: { es: 'Adopción', en: 'Adoption' },
  IMMI: { es: 'Inmigración', en: 'Immigration' },
  NATU: { es: 'Naturalización', en: 'Naturalization' },
  PROB: { es: 'Validación del testamento', en: 'Probate' },
  RETI: { es: 'Jubilación', en: 'Retirement' },
  FCOM: { es: 'Primera comunión', en: 'First communion' },
  ORDN: { es: 'Ordenación', en: 'Ordination' },
  BARM: { es: 'Bar mitzvá', en: 'Bar mitzvah' },
  BASM: { es: 'Bat mitzvá', en: 'Bat mitzvah' },
  BLES: { es: 'Bendición', en: 'Blessing' },
  GRAD: { es: 'Graduación', en: 'Graduation' },
  RELI: { es: 'Religión', en: 'Religion' },
  NATI: { es: 'Nacionalidad', en: 'Nationality' },
  TITL: { es: 'Título', en: 'Title' },
  DSCR: { es: 'Descripción física', en: 'Physical description' },
  PROP: { es: 'Propiedades', en: 'Property' },
  CAST: { es: 'Casta', en: 'Caste' },
  DIVF: { es: 'Demanda de divorcio', en: 'Divorce filing' },
  ANUL: { es: 'Anulación', en: 'Annulment' },
  ENGA: { es: 'Compromiso', en: 'Engagement' },
  MARC: { es: 'Capitulaciones matrimoniales', en: 'Marriage contract' },
  MARL: { es: 'Licencia matrimonial', en: 'Marriage license' },
  MARS: { es: 'Acuerdo matrimonial', en: 'Marriage settlement' },
  FACT: { es: 'Dato', en: 'Fact' }
}

/** Words the import writes into notes and titles. */
type ImportWord = 'dateInFile' | 'age' | 'cause' | 'agency' | 'address' | 'publication' | 'text' | 'related'
  | 'untitledSource' | 'unnamedRepository' | 'importedTask'

const IMPORT_WORDS: Record<Locale, Record<ImportWord, string>> = {
  es: {
    dateInFile: 'Fecha en el archivo',
    age: 'Edad',
    cause: 'Causa',
    agency: 'Institución',
    address: 'Dirección',
    publication: 'Publicación',
    text: 'Texto',
    related: 'Relacionado',
    untitledSource: 'Fuente sin título',
    unnamedRepository: 'Archivo sin nombre',
    importedTask: 'Tarea importada'
  },
  en: {
    dateInFile: 'Date in the file',
    age: 'Age',
    cause: 'Cause',
    agency: 'Agency',
    address: 'Address',
    publication: 'Publication',
    text: 'Text',
    related: 'Related',
    untitledSource: 'Untitled source',
    unnamedRepository: 'Unnamed archive',
    importedTask: 'Imported task'
  }
}

/** EVEN/TYPE words (folded) that name a Raíces type: the labels in every language plus common synonyms. */
const TYPE_WORDS: Record<string, EventType> = {
  ...Object.fromEntries(enumLabelsInAllLocales('eventType').map(({ value, label }) => [foldText(label), value])),
  'military': 'military',
  'military service': 'military',
  'servicio militar': 'military',
  'baptism': 'baptism',
  'christening': 'baptism',
  'bautizo': 'baptism',
  'marriage': 'marriage',
  'boda': 'marriage',
  'banns': 'marriage_banns',
  'census': 'census',
  'padron': 'census',
  'emigration': 'emigration',
  'residence': 'residence',
  'occupation': 'occupation',
  'oficio': 'occupation',
  'education': 'education'
}

const VALUE_TYPES: EventType[] = ['occupation', 'education', 'military']

/** Bookkeeping tags with nothing to import. */
const IGNORED = new Set([
  'CHAN', 'CREA', 'RIN', 'RFN', 'AFN', 'REFN', 'UID', '_UID', '_UPD', 'SUBM', 'ANCI', 'DESI',
  'NCHI', 'NMR', 'IDNO', 'SSN', 'EXID', '_FSFTID', 'FSID', '_PHOTO', '_PRIM', 'ABBR', 'TYPE', 'SUBN', 'LANG'
])

const NAME_KIND_BY_TYPE: Record<string, NameKind> = {
  married: 'married',
  aka: 'alias',
  alias: 'alias',
  nickname: 'alias',
  religious: 'religious',
  baptism: 'religious',
  birth: 'variant',
  maiden: 'variant',
  immigrant: 'variant',
  variant: 'variant'
}

/** FAMC/PEDI values ("step" is not standard but some programs write it). */
const PEDIGREE_RELATIONS: Record<string, ChildRelation> = { birth: 'biological', adopted: 'adopted', foster: 'foster', step: 'step', stepchild: 'step' }

const QUALITY_BY_QUAY: Record<string, CitationQuality> = { 3: 'primary', 2: 'secondary', 1: 'questionable', 0: 'questionable' }

/** Spanish surname particles: "de la Fuente" is one surname, not two. */
const PARTICLES = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'i', 'da', 'das', 'do', 'dos', 'van', 'von', 'der', 'di', 'du', 'mac', 'mc', 'san', 'santa'])

const SPAIN = new Set(['espana', 'spain', 'espagne', 'spanien', 'spagna'])

const COUNTRIES = new Set([
  'portugal', 'francia', 'france', 'andorra', 'italia', 'italy', 'alemania', 'germany', 'reino unido',
  'united kingdom', 'inglaterra', 'england', 'suiza', 'switzerland', 'belgica', 'belgium', 'holanda',
  'paises bajos', 'netherlands', 'marruecos', 'morocco', 'argentina', 'mexico', 'cuba', 'uruguay',
  'chile', 'venezuela', 'colombia', 'peru', 'bolivia', 'paraguay', 'ecuador', 'brasil', 'brazil',
  'puerto rico', 'republica dominicana', 'filipinas', 'philippines', 'estados unidos', 'usa',
  'united states', 'united states of america', 'canada', 'australia', 'guatemala', 'honduras',
  'el salvador', 'nicaragua', 'costa rica', 'panama'
])

const PROVINCES = new Set([
  'alava', 'araba', 'albacete', 'alicante', 'alacant', 'almeria', 'asturias', 'avila', 'badajoz',
  'baleares', 'illes balears', 'islas baleares', 'barcelona', 'burgos', 'caceres', 'cadiz', 'cantabria',
  'castellon', 'castello', 'ciudad real', 'cordoba', 'a coruna', 'la coruna', 'coruna', 'cuenca',
  'girona', 'gerona', 'granada', 'guadalajara', 'gipuzkoa', 'guipuzcoa', 'huelva', 'huesca', 'jaen',
  'leon', 'lleida', 'lerida', 'lugo', 'madrid', 'malaga', 'murcia', 'navarra', 'ourense', 'orense',
  'palencia', 'las palmas', 'pontevedra', 'la rioja', 'rioja', 'salamanca', 'santa cruz de tenerife',
  'segovia', 'sevilla', 'soria', 'tarragona', 'teruel', 'toledo', 'valencia', 'valladolid', 'bizkaia',
  'vizcaya', 'zamora', 'zaragoza', 'ceuta', 'melilla'
])

// ---------------------------------------------------------------------------------------------
// Pure helpers (exported for tests)

/** Splits "García López" into two surnames; keeps compound surnames ("de la Fuente") whole. */
export function splitSurnames(text: string): [string, string] {
  const clean = text.replace(/\s+/g, ' ').trim()
  const withY = clean.match(/^(\S+) y (\S+)$/i)
  if (withY && !PARTICLES.has(foldText(withY[1]!))) return [withY[1]!, withY[2]!]
  const words = clean.split(' ')
  if (words.length === 2 && !words.some(w => PARTICLES.has(foldText(w)))) return [words[0]!, words[1]!]
  return [clean, '']
}

export interface ParsedName {
  givenNames: string
  surname1: string
  surname2: string
  nickname: string | null
}

/** NAME line plus its pieces (GIVN, SURN, SPFX, NICK). SURN may list both surnames, comma-separated. */
export function parseName(node: GedcomNode): ParsedName {
  const value = node.value.replace(/\s+/g, ' ').trim()
  const groups = [...value.matchAll(/\/([^/]*)\/?/g)].map(m => m[1]!.trim())
  const outside = value.replace(/\/[^/]*\/?/g, ' ').replace(/\s+/g, ' ').trim()
  const givenNames = childValue(node, 'GIVN').replace(/,\s*/g, ' ') || outside

  let surname1: string
  let surname2: string
  const surn = childValue(node, 'SURN')
  if (surn) {
    const pieces = surn.split(',').map(s => s.trim()).filter(Boolean)
    if (pieces.length >= 2) [surname1, surname2] = [pieces[0]!, pieces.slice(1).join(' ')]
    else [surname1, surname2] = splitSurnames(pieces[0] ?? '')
    const prefix = childValue(node, 'SPFX')
    if (prefix && surname1 && !foldText(surname1).startsWith(foldText(prefix) + ' ')) surname1 = `${prefix} ${surname1}`
  } else {
    const nonEmpty = groups.filter(Boolean)
    if (nonEmpty.length >= 2) [surname1, surname2] = [nonEmpty[0]!, nonEmpty.slice(1).join(' ')]
    else [surname1, surname2] = splitSurnames(nonEmpty[0] ?? '')
  }
  // Some programs write an unknown name as "_____" or "?".
  const known = (text: string) => (/^[\s_?.-]*$/.test(text) ? '' : text)
  return { givenNames: known(givenNames), surname1: known(surname1), surname2: known(surname2), nickname: childValue(node, 'NICK') || null }
}

/** "Pueblo, Municipio, Provincia, País" into the parts of a Raíces place; `defaultCountry` when it names none. */
export function parsePlaceText(text: string, defaultCountry: string): Omit<PlaceDraft, 'key' | 'latitude' | 'longitude'> {
  const parts = text.split(',').map(p => p.replace(/\s+/g, ' ').trim()).filter(Boolean)
  let country = defaultCountry
  let province: string | null = null
  const last = parts.length > 1 ? foldText(parts[parts.length - 1]!) : ''
  if (SPAIN.has(last)) {
    parts.pop()
    country = 'España'
  } else if (COUNTRIES.has(last) || parts.length >= 5) {
    country = parts.pop()!
  }
  if (parts.length >= 2 && PROVINCES.has(foldText(parts[parts.length - 1]!))) province = parts.pop()!
  const name = parts[0] ?? text.trim()
  let municipality: string | null = null
  if (parts.length >= 3 && !province) {
    province = parts[parts.length - 1]!
    municipality = parts[parts.length - 2]!
  } else if (parts.length >= 2) {
    municipality = parts[parts.length - 1]!
  }
  return { name, municipality, province, country }
}

/** "N42.5", "W6.12", "-6.12" into a signed number. */
export function parseCoordinate(text: string): number | null {
  const match = text.trim().toUpperCase().match(/^([NSEW])?\s*(-?\d+(?:\.\d+)?)$/)
  if (!match) return null
  const value = Number(match[2])
  return match[1] === 'S' || match[1] === 'W' ? -Math.abs(value) : value
}

export function guessSourceKind(title: string): SourceKind {
  const t = foldText(title)
  if (/registro civil|juzgado|acta de (nacimiento|matrimonio|defuncion)|certificado/.test(t)) return 'civil_registry'
  if (/parroquia|parroquial|bautismo|bautizo|defunciones|desposorios|matrimonios|confirmaciones|casados|difuntos|parish/.test(t)) return 'parish_register'
  if (/padron|censo|census|catastro de ensenada|vecindario/.test(t)) return /catastro/.test(t) ? 'cadastre' : 'census'
  if (/catastro/.test(t)) return 'cadastre'
  if (/notari|protocolo|escribano/.test(t)) return 'notarial'
  if (/militar|quinta|reemplazo|military/.test(t)) return 'military'
  if (/periodico|diario|boletin|gaceta|newspaper/.test(t)) return 'newspaper'
  if (/^https?:|familysearch|myheritage|geneanet|ancestry|pares\b|web/.test(t)) return 'website'
  return 'other'
}

function roleFromText(text: string): ParticipantRole | null {
  const t = foldText(text)
  if (/padrin|madrin|godfather|godmother|godparent|sponsor|^godp$/.test(t)) return 'godparent'
  if (/testig|witn/.test(t)) return 'witness'
  if (/oficiant|officia|celebrant|parroco|sacerdote|presbitero|^cura\b|ecónomo|economo|priest|clergy|minister/.test(t)) return 'officiant'
  if (/declarant|informant/.test(t)) return 'informant'
  if (/^(padre|father|fath)\b/.test(t)) return 'father'
  if (/^(madre|mother|moth)\b/.test(t)) return 'mother'
  return null
}

function eventTypeFromText(text: string): EventType | null {
  return TYPE_WORDS[foldText(text)] ?? null
}

// ---------------------------------------------------------------------------------------------

/** Warnings by code and parameters, counted; the client words them in its language. */
class Warnings {
  private entries = new Map<string, GedcomWarning>()
  add(code: GedcomWarningCode, params: Record<string, string> = {}) {
    const key = JSON.stringify([code, params])
    const entry = this.entries.get(key)
    if (entry) entry.count++
    else this.entries.set(key, { code, params, count: 1 })
  }

  list(): GedcomWarning[] {
    return [...this.entries.values()]
  }
}

interface EventDraft {
  type: EventType
  value: string | null
  date: FuzzyDate | null
  placeKey: string | null
  description: string | null
  notes: string | null
  node: GedcomNode
}

export function readGedcom(text: string, options: ReadOptions = {}): ImportPlan {
  const newId = options.newId ?? (() => crypto.randomUUID())
  const now = options.now ?? new Date()
  const locale = options.locale ?? 'es'
  const defaultCountry = options.defaultCountry ?? resolveDefaultCountry(null, locale)
  const words = IMPORT_WORDS[locale]
  const warnings = new Warnings()
  const { records, badLines } = parseGedcomLines(text)
  if (records[0]?.tag !== 'HEAD') {
    throw appError(400, 'gedcomNotGedcom')
  }
  if (badLines.length) {
    warnings.add('unreadableLines', { lines: `${badLines.slice(0, 5).join(', ')}${badLines.length > 5 ? '…' : ''}` })
  }

  const plan: ImportPlan = {
    persons: [],
    personNames: [],
    families: [],
    familyChildren: [],
    events: [],
    eventParticipants: [],
    repositories: [],
    sources: [],
    citations: [],
    researchTasks: [],
    places: [],
    mediaRefs: [],
    warnings: []
  }

  const byXref = new Map<string, GedcomNode>()
  for (const record of records) if (record.xref) byXref.set(record.xref, record)
  const ofTag = (tag: string) => records.filter(r => r.tag === tag && r.xref)

  for (const record of records) {
    if (!['HEAD', 'TRLR', 'INDI', 'FAM', 'SOUR', 'REPO', 'NOTE', 'SNOTE', 'OBJE', 'SUBM', 'SUBN'].includes(record.tag)) {
      warnings.add('recordsSkipped', { tag: record.tag })
    }
  }

  const personIds = new Map(ofTag('INDI').map(r => [r.xref!, newId()]))
  const familyIds = new Map(ofTag('FAM').map(r => [r.xref!, newId()]))
  const sourceIds = new Map(ofTag('SOUR').map(r => [r.xref!, newId()]))
  const repositoryIds = new Map(ofTag('REPO').map(r => [r.xref!, newId()]))
  const pointerTo = (map: Map<string, string>, value: string) => (isPointer(value) ? map.get(value.trim()) : undefined)

  function noteText(node: GedcomNode): string {
    if (isPointer(node.value)) {
      const record = byXref.get(node.value.trim())
      return record && (record.tag === 'NOTE' || record.tag === 'SNOTE') ? record.value.trim() : ''
    }
    return node.value.trim()
  }

  function notesOf(node: GedcomNode, ...extra: Array<string | null | undefined>): string | null {
    const text = [...children(node, 'NOTE'), ...children(node, 'SNOTE')].map(noteText)
      .concat(extra.map(e => e?.trim() ?? ''))
      .filter(Boolean)
      .join('\n\n')
    return text || null
  }

  function addressText(node: GedcomNode | undefined): string | null {
    if (!node) return null
    const pieces = node.value.trim() ? [node.value.trim()] : ['ADR1', 'ADR2', 'ADR3', 'CITY', 'STAE', 'POST', 'CTRY'].map(t => childValue(node, t)).filter(Boolean)
    return pieces.join('\n') || null
  }

  // Places, deduplicated by their full text.
  const placeKeys = new Map<string, PlaceDraft>()
  function placeKey(node: GedcomNode | undefined): string | null {
    const text = node?.value.replace(/\s+/g, ' ').trim()
    if (!node || !text) return null
    const key = foldText(text)
    let draft = placeKeys.get(key)
    if (!draft) {
      draft = { key, ...parsePlaceText(text, defaultCountry), latitude: null, longitude: null }
      placeKeys.set(key, draft)
      plan.places.push(draft)
    }
    const map = child(node, 'MAP')
    if (map && draft.latitude === null) {
      const lat = parseCoordinate(childValue(map, 'LATI'))
      const long = parseCoordinate(childValue(map, 'LONG'))
      if (lat !== null && long !== null && Math.abs(lat) <= 90 && Math.abs(long) <= 180) {
        draft.latitude = lat
        draft.longitude = long
      }
    }
    return key
  }

  function mediaFiles(node: GedcomNode): string[] {
    const obje = isPointer(node.value) ? byXref.get(node.value.trim()) : node
    if (!obje || obje.tag !== 'OBJE') return []
    return children(obje, 'FILE').map(f => f.value.trim()).filter(Boolean)
  }

  function addMedia(node: GedcomNode, target: MediaTarget) {
    for (const obje of children(node, 'OBJE')) {
      const files = mediaFiles(obje)
      if (!files.length) warnings.add('mediaWithoutPath')
      for (const file of files) plan.mediaRefs.push({ file, target })
    }
  }

  // Inline sources ("1 SOUR texto") become one source per distinct text.
  const inlineSources = new Map<string, string>()

  function addCitations(node: GedcomNode, target: { personId?: string, eventId?: string, familyId?: string }) {
    for (const sour of children(node, 'SOUR')) {
      let sourceId = pointerTo(sourceIds, sour.value)
      if (!sourceId && isPointer(sour.value)) {
        warnings.add('citationsToMissingSources')
        continue
      }
      if (!sourceId) {
        const title = sour.value.trim().split('\n')[0]!.slice(0, 500) || words.untitledSource
        sourceId = inlineSources.get(title)
        if (!sourceId) {
          sourceId = newId()
          inlineSources.set(title, sourceId)
          plan.sources.push({ id: sourceId, title, kind: guessSourceKind(title), notes: sour.value.includes('\n') ? sour.value.trim() : null })
        }
      }
      const data = child(sour, 'DATA')
      const transcription = [data ? children(data, 'TEXT') : [], children(sour, 'TEXT')].flat().map(t => t.value.trim()).filter(Boolean).join('\n\n')
      const id = newId()
      plan.citations.push({
        id,
        sourceId,
        detail: childValue(sour, 'PAGE') || null,
        transcription: transcription || null,
        quality: QUALITY_BY_QUAY[childValue(sour, 'QUAY')] ?? 'unknown',
        notes: notesOf(sour),
        personId: target.personId ?? null,
        eventId: target.eventId ?? null,
        familyId: target.familyId ?? null
      })
      addMedia(sour, { citationId: id })
    }
  }

  /** The Raíces event for a GEDCOM event or attribute node, or null if the tag is not an event. */
  function readEvent(node: GedcomNode): EventDraft | null {
    const typeText = childValue(node, 'TYPE')
    const lineValue = node.value.trim() === 'Y' ? '' : node.value.trim()
    let type: EventType
    let value: string | null = null
    let description: string | null = null

    if (node.tag === 'EVEN' || node.tag === 'FACT') {
      const named = typeText ? eventTypeFromText(typeText) : null
      if (named && named !== 'other') {
        type = named
        if (VALUE_TYPES.includes(named)) value = lineValue || null
        else description = lineValue || null
      } else {
        type = 'other'
        value = typeText || OTHER_BY_TAG[node.tag]?.[locale] || enumLabel('eventType', 'other', locale)
        description = lineValue || null
      }
    } else if (EVENT_BY_TAG[node.tag]) {
      type = EVENT_BY_TAG[node.tag]!
      if (VALUE_TYPES.includes(type)) value = lineValue || typeText || null
      else description = [lineValue, typeText].filter(Boolean).join(' · ') || null
    } else if (OTHER_BY_TAG[node.tag]) {
      type = 'other'
      value = OTHER_BY_TAG[node.tag]![locale]
      description = [lineValue, typeText].filter(Boolean).join(' · ') || null
    } else {
      return null
    }

    const rawDate = childValue(node, 'DATE')
    const date = parseGedcomDate(rawDate)
    const extra: string[] = []
    if (rawDate && !date) {
      extra.push(`${words.dateInFile}: ${rawDate}`)
      warnings.add('unparsedDates')
    }
    const age = childValue(node, 'AGE')
    if (age) extra.push(`${words.age}: ${age}`)
    const cause = childValue(node, 'CAUS')
    if (cause) extra.push(`${words.cause}: ${cause}`)
    const agency = childValue(node, 'AGNC')
    if (agency) extra.push(`${words.agency}: ${agency}`)
    const address = addressText(child(node, 'ADDR'))
    if (address) extra.push(`${words.address}: ${address}`)
    return { type, value, date, placeKey: placeKey(child(node, 'PLAC')), description, notes: notesOf(node, ...extra), node }
  }

  function hasContent(e: EventDraft): boolean {
    return !!(e.date || e.placeKey || e.value || e.description || e.notes || child(e.node, 'SOUR') || child(e.node, 'OBJE'))
  }

  const eventsByPerson = new Map<string, Array<{ id: string, type: EventType }>>()
  const eventsByFamily = new Map<string, Array<{ id: string, type: EventType }>>()
  /** Event-level ASSO (RootsMagic, Gramps, GEDCOM 7): attached to that event. */
  const eventAssociations: Array<{ eventId: string, node: GedcomNode }> = []

  function saveEvent(draft: EventDraft, owner: { personIds: string[], familyId?: string }) {
    const id = newId()
    plan.events.push({
      id,
      type: draft.type,
      value: draft.value,
      date: draft.date,
      dateSort: fuzzyDateSortKey(draft.date),
      placeKey: draft.placeKey,
      placeId: null,
      familyId: owner.familyId ?? null,
      description: draft.description,
      notes: draft.notes
    })
    for (const personId of owner.personIds) {
      plan.eventParticipants.push({ id: newId(), eventId: id, personId, role: 'principal' })
      const list = eventsByPerson.get(personId) ?? []
      list.push({ id, type: draft.type })
      eventsByPerson.set(personId, list)
    }
    if (owner.familyId) {
      const list = eventsByFamily.get(owner.familyId) ?? []
      list.push({ id, type: draft.type })
      eventsByFamily.set(owner.familyId, list)
    }
    addCitations(draft.node, { eventId: id })
    addMedia(draft.node, { eventId: id })
    for (const asso of children(draft.node, 'ASSO')) eventAssociations.push({ eventId: id, node: asso })
  }

  function unknownTag(record: 'person' | 'family', tag: string) {
    if (IGNORED.has(tag)) return
    warnings.add(record === 'person' ? 'personDataSkipped' : 'familyDataSkipped', { tag })
  }

  // Repositories.
  for (const record of ofTag('REPO')) {
    plan.repositories.push({
      id: repositoryIds.get(record.xref!)!,
      name: childValue(record, 'NAME') || words.unnamedRepository,
      address: addressText(child(record, 'ADDR')),
      phone: childValue(record, 'PHON') || null,
      email: childValue(record, 'EMAIL') || null,
      url: childValue(record, 'WWW') || null,
      notes: notesOf(record)
    })
  }

  // Sources.
  for (const record of ofTag('SOUR')) {
    const id = sourceIds.get(record.xref!)!
    const repo = child(record, 'REPO')
    const title = childValue(record, 'TITL').split('\n')[0] || childValue(record, 'ABBR') || words.untitledSource
    const publication = childValue(record, 'PUBL')
    const text = children(record, 'TEXT').map(t => t.value.trim()).filter(Boolean).join('\n\n')
    plan.sources.push({
      id,
      title,
      kind: guessSourceKind(title),
      repositoryId: repo ? pointerTo(repositoryIds, repo.value) ?? null : null,
      author: childValue(record, 'AUTH') || null,
      callNumber: repo ? childValue(repo, 'CALN') || null : null,
      notes: notesOf(record, publication ? `${words.publication}: ${publication}` : null, text ? `${words.text}: ${text}` : null)
    })
    addMedia(record, { sourceId: id })
  }

  // People.
  const pedigrees = new Map<string, ChildRelation>()
  /** Children by family, from their own FAMC lines (some files omit the family's CHIL). */
  const famcChildren = new Map<string, string[]>()
  const associations: Array<{ personId: string, node: GedcomNode }> = []
  const diedOrBuried = new Set<string>()
  const restricted = new Set<string>()
  const birthYears = new Map<string, number>()
  const personNotesExtra = new Map<string, string[]>()

  for (const record of ofTag('INDI')) {
    const id = personIds.get(record.xref!)!
    const names = children(record, 'NAME')
    const primary = names[0] ? parseName(names[0]) : { givenNames: '', surname1: '', surname2: '', nickname: null }
    const sexTag = childValue(record, 'SEX').toUpperCase()
    const sex: Sex = sexTag === 'M' ? 'male' : sexTag === 'F' ? 'female' : 'unknown'

    plan.persons.push({
      id,
      givenNames: primary.givenNames.slice(0, 200),
      surname1: primary.surname1.slice(0, 200),
      surname2: primary.surname2.slice(0, 200),
      nickname: primary.nickname,
      sex,
      living: false,
      notes: null
    })
    if (names[0]) addCitations(names[0], { personId: id })
    for (const node of names.slice(1)) {
      const name = parseName(node)
      plan.personNames.push({
        id: newId(),
        personId: id,
        kind: NAME_KIND_BY_TYPE[foldText(childValue(node, 'TYPE'))] ?? 'variant',
        givenNames: name.givenNames.slice(0, 200),
        surname1: name.surname1.slice(0, 200),
        surname2: name.surname2.slice(0, 200),
        note: notesOf(node)
      })
      addCitations(node, { personId: id })
    }

    for (const node of record.children) {
      switch (node.tag) {
        case 'NAME': case 'SEX': case 'NOTE': case 'SNOTE': case 'SOUR': case 'OBJE': case 'FAMS':
          continue
        case 'FAMC': {
          const familyId = pointerTo(familyIds, node.value)
          if (familyId) famcChildren.set(familyId, [...(famcChildren.get(familyId) ?? []), id])
          const pedi = foldText(childValue(node, 'PEDI'))
          const relation = pedi ? PEDIGREE_RELATIONS[pedi] ?? 'unknown' : undefined
          if (familyId && relation) pedigrees.set(`${familyId}:${id}`, relation)
          continue
        }
        case 'ASSO':
          associations.push({ personId: id, node })
          continue
        case 'RESN':
          // privacy/confidential: what Raíces means by the «Vive» flag ("treat with more care").
          if (/privacy|confidential/i.test(node.value)) restricted.add(id)
          continue
        case '_TODO': {
          const [first = '', ...rest] = node.value.trim().split('\n')
          const notes = notesOf(node)
          const title = first.trim() || notes?.split('\n')[0] || words.importedTask
          const details = [rest.join('\n').trim(), notes].filter(Boolean).join('\n\n') || null
          plan.researchTasks.push({ id: newId(), title: title.slice(0, 500), details, personId: id })
          continue
        }
        case 'ALIA': {
          const alias = node.value.trim()
          if (alias && !isPointer(alias)) {
            const name = parseName({ ...node, value: alias, children: [] })
            plan.personNames.push({ id: newId(), personId: id, kind: 'alias', givenNames: name.givenNames, surname1: name.surname1, surname2: name.surname2, note: null })
          }
          continue
        }
      }
      if (node.tag === 'DEAT' || node.tag === 'BURI' || node.tag === 'CREM') diedOrBuried.add(id)
      const draft = readEvent(node)
      if (!draft) {
        unknownTag('person', node.tag)
        continue
      }
      if (FAMILY_EVENT_TYPES.includes(draft.type)) {
        // A couple event written on a person: keep it, as an «Otro» event.
        draft.value = enumLabel('eventType', draft.type, locale)
        draft.type = 'other'
      }
      if ((draft.type === 'birth' || draft.type === 'baptism') && draft.date) {
        const year = fuzzyDateYear(draft.date)!
        birthYears.set(id, Math.max(birthYears.get(id) ?? year, year))
      }
      if (hasContent(draft)) saveEvent(draft, { personIds: [id] })
    }

    const person = plan.persons[plan.persons.length - 1]!
    person.notes = notesOf(record)
    addCitations(record, { personId: id })
    addMedia(record, { personId: id })
  }

  // Families.
  const parentsOf = new Map<string, string[]>()
  /** True when `ancestor` is `person` or one of their ancestors, following links added so far. */
  function isAncestor(ancestor: string, person: string): boolean {
    const seen = new Set<string>()
    const stack = [person]
    while (stack.length) {
      const current = stack.pop()!
      if (current === ancestor) return true
      if (seen.has(current)) continue
      seen.add(current)
      stack.push(...(parentsOf.get(current) ?? []))
    }
    return false
  }

  for (const record of ofTag('FAM')) {
    const id = familyIds.get(record.xref!)!
    let partner1Id = pointerTo(personIds, childValue(record, 'HUSB')) ?? null
    let partner2Id = pointerTo(personIds, childValue(record, 'WIFE')) ?? null
    if (partner1Id && partner1Id === partner2Id) partner2Id = null
    if (!partner1Id && partner2Id) [partner1Id, partner2Id] = [partner2Id, null]

    const childIds: string[] = []
    for (const chil of children(record, 'CHIL')) {
      const childId = pointerTo(personIds, chil.value)
      if (!childId || childIds.includes(childId)) continue
      childIds.push(childId)
      const rel = foldText([childValue(chil, '_FREL'), childValue(chil, '_MREL')].join(' '))
      const relation: ChildRelation | undefined = /adopt/.test(rel) ? 'adopted' : /step/.test(rel) ? 'step' : /foster/.test(rel) ? 'foster' : undefined
      if (relation && !pedigrees.has(`${id}:${childId}`)) pedigrees.set(`${id}:${childId}`, relation)
    }
    for (const childId of famcChildren.get(id) ?? []) {
      if (!childIds.includes(childId)) childIds.push(childId)
    }

    const eventNodes = record.children.filter(n => !['HUSB', 'WIFE', 'CHIL', 'NOTE', 'SNOTE', 'SOUR', 'OBJE'].includes(n.tag))
    const married = record.children.some(n => n.tag === 'MARR' || n.tag === 'MARB')
    if (!partner1Id && !partner2Id && !childIds.length) {
      warnings.add('emptyFamilies')
      continue
    }
    plan.families.push({ id, partner1Id, partner2Id, kind: married ? 'marriage' : 'unknown', notes: notesOf(record) })

    const partners = [partner1Id, partner2Id].filter((p): p is string => !!p)
    childIds.forEach((childId, sortOrder) => {
      if (partners.includes(childId) || partners.some(p => isAncestor(childId, p))) {
        warnings.add('cyclicLinks')
        return
      }
      plan.familyChildren.push({ familyId: id, childId, relation: pedigrees.get(`${id}:${childId}`) ?? 'biological', sortOrder })
      parentsOf.set(childId, [...(parentsOf.get(childId) ?? []), ...partners])
    })

    for (const node of eventNodes) {
      const draft = readEvent(node)
      if (!draft) {
        unknownTag('family', node.tag)
        continue
      }
      if (!hasContent(draft)) continue
      if (FAMILY_EVENT_TYPES.includes(draft.type)) saveEvent(draft, { personIds: [], familyId: id })
      else if (partners.length) saveEvent(draft, { personIds: partners })
    }
    addCitations(record, { familyId: id })
    addMedia(record, { familyId: id })
  }

  // Associations: godparents, witnesses… become participants of the event they name.
  const personById = new Map(plan.persons.map(p => [p.id, p]))
  const familiesOfPerson = (personId: string) => plan.families.filter(f => f.partner1Id === personId || f.partner2Id === personId).map(f => f.id)
  const seenParticipants = new Set(plan.eventParticipants.map(p => `${p.eventId}:${p.personId}:${p.role}`))

  function addParticipant(eventId: string, personId: string, role: ParticipantRole, note: string | null) {
    const key = `${eventId}:${personId}:${role}`
    if (seenParticipants.has(key)) return
    seenParticipants.add(key)
    plan.eventParticipants.push({ id: newId(), eventId, personId, role, note })
  }

  function relationOf(node: GedcomNode): { role: ParticipantRole, eventHint: EventType | null, text: string } {
    const rela = childValue(node, 'RELA')
    const roleNode = child(node, 'ROLE')
    const text = rela || [roleNode?.value, roleNode ? childValue(roleNode, 'PHRASE') : ''].filter(Boolean).join(' ')
    const hint = text.match(/\(([^)]+)\)\s*$/)
    const roleText = hint ? text.slice(0, hint.index).trim() : text
    return { role: roleFromText(roleText) ?? 'other', eventHint: hint ? eventTypeFromText(hint[1]!) : null, text }
  }

  for (const { eventId, node } of eventAssociations) {
    const associate = pointerTo(personIds, node.value)
    if (!associate) continue
    const { role, text } = relationOf(node)
    addParticipant(eventId, associate, role, role === 'other' ? text || null : notesOf(node))
  }

  for (const { personId, node } of associations) {
    const associate = pointerTo(personIds, node.value)
    if (!associate) continue
    const { role, eventHint, text } = relationOf(node)
    const own = eventsByPerson.get(personId) ?? []
    const ofFamilies = familiesOfPerson(personId).flatMap(f => eventsByFamily.get(f) ?? [])
    const wanted: EventType[] = eventHint ? [eventHint] : role === 'godparent' ? ['baptism', 'confirmation', 'birth'] : []
    let target: string | undefined
    for (const type of wanted) {
      target = [...own, ...ofFamilies].find(e => e.type === type)?.id
      if (target) break
    }
    if (target) {
      addParticipant(target, associate, role, role === 'other' ? text || null : notesOf(node))
    } else {
      const line = `${text || words.related}: ${displayName(personById.get(associate)! as { givenNames: string, surname1: string, surname2: string }, locale)}`
      personNotesExtra.set(personId, [...(personNotesExtra.get(personId) ?? []), line])
      warnings.add('relationsWithoutEvent')
    }
  }

  for (const person of plan.persons) {
    const extra = personNotesExtra.get(person.id)
    if (extra) person.notes = [person.notes, extra.join('\n')].filter(Boolean).join('\n\n')
    // Raíces presumes people dead; mark as living those the file restricts for privacy and whoever
    // was born in the last century with no death or burial on record.
    const born = birthYears.get(person.id)
    if (restricted.has(person.id) || mayBeLiving(born, diedOrBuried.has(person.id), now)) person.living = true
  }

  plan.warnings = warnings.list()
  return plan
}
