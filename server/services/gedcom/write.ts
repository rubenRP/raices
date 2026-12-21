/**
 * Writes the whole tree as GEDCOM 5.5.1 (UTF-8), the format other genealogy programs import.
 *
 * GEDCOM has no place for some Raíces data, so the export is for exchange, not a backup (that is
 * the JSON export): source kinds, family kinds other than marriage, step-children, place parishes
 * and closed research tasks are left out, and some fields are folded into notes.
 *
 * Living people (the «Vive» flag) are redacted unless `includeLiving` is set: they keep their
 * place in the tree as «Privado» / "Private" with their sex, and nothing else about them is written.
 * Either way they carry RESN privacy, which reads back as the flag.
 *
 * Words the file needs (event types, roles, note prefixes) are written in `locale`, the language
 * of whoever exports; the reader understands both languages.
 */
import type { ChildRelation, EventType, NameKind, ParticipantRole, Sex } from '../../../shared/constants/domain'
import { formatGedcomDate, type FuzzyDate } from '../../../shared/utils/dates'
import { enumLabel } from '../../../shared/utils/labels'
import type { Locale } from '../../../shared/utils/locale'
import { compareByName } from '../../../shared/utils/names'
import type * as schema from '../../db/schema'
import { GedcomWriter } from './lines'

export interface GedcomSnapshot {
  persons: Array<typeof schema.persons.$inferSelect>
  personNames: Array<typeof schema.personNames.$inferSelect>
  places: Array<typeof schema.places.$inferSelect>
  families: Array<typeof schema.families.$inferSelect>
  familyChildren: Array<typeof schema.familyChildren.$inferSelect>
  events: Array<typeof schema.events.$inferSelect>
  eventParticipants: Array<typeof schema.eventParticipants.$inferSelect>
  repositories: Array<typeof schema.repositories.$inferSelect>
  sources: Array<typeof schema.sources.$inferSelect>
  citations: Array<typeof schema.citations.$inferSelect>
  media: Array<typeof schema.media.$inferSelect>
  mediaLinks: Array<typeof schema.mediaLinks.$inferSelect>
  researchTasks: Array<typeof schema.researchTasks.$inferSelect>
}

export interface GedcomExportOptions {
  /** Write living people in full instead of redacting them. */
  includeLiving: boolean
  locale: Locale
  /** Country written for places saved without one (see `resolveDefaultCountry`). */
  defaultCountry?: string
  now?: Date
}

const FILE_WORDS: Record<Locale, { language: string, private: string, callNumber: string, years: string, web: string }> = {
  es: { language: 'Spanish', private: 'Privado', callNumber: 'Signatura', years: 'Años', web: 'Web' },
  en: { language: 'English', private: 'Private', callNumber: 'Call number', years: 'Years', web: 'Web' }
}

/** GEDCOM tag for each event type. Types without a tag of their own are written as EVEN + TYPE. */
export const EVENT_TAGS: Record<EventType, string> = {
  birth: 'BIRT',
  baptism: 'BAPM',
  confirmation: 'CONF',
  marriage_banns: 'MARB',
  marriage: 'MARR',
  divorce: 'DIV',
  death: 'DEAT',
  burial: 'BURI',
  occupation: 'OCCU',
  residence: 'RESI',
  education: 'EDUC',
  military: 'EVEN',
  emigration: 'EMIG',
  census: 'CENS',
  will: 'WILL',
  other: 'EVEN'
}

/** Values of the 5.5.1 NAME TYPE tag (or a user-defined word) for each name kind. */
export const NAME_TYPES: Record<NameKind, string> = {
  variant: 'variant',
  religious: 'religious',
  married: 'married',
  alias: 'aka'
}

const PEDIGREE: Partial<Record<ChildRelation, string>> = { biological: 'birth', adopted: 'adopted', foster: 'foster' }

const SEX_TAGS: Record<Sex, string> = { male: 'M', female: 'F', unknown: 'U' }

/** QUAY: 3 direct evidence, 2 secondary, 1 questionable. */
const QUALITY: Record<string, string | undefined> = { primary: '3', secondary: '2', questionable: '1' }

/** Role label as written in ASSO/RELA, by sex where the language distinguishes it. */
export function roleLabel(role: ParticipantRole, sex: Sex, locale: Locale): string {
  if (role === 'godparent') {
    const [male, female] = locale === 'es' ? ['Padrino', 'Madrina'] : ['Godfather', 'Godmother']
    if (sex === 'male') return male
    if (sex === 'female') return female
  }
  return enumLabel('participantRole', role, locale)
}

/** "San Andrés de las Puentes, Torre del Bierzo, León, España": smallest to largest. */
export function placeText(place: typeof schema.places.$inferSelect, defaultCountry = ''): string {
  const parts = [place.name, place.municipality, place.province, place.country || defaultCountry]
    .map(p => p?.trim() ?? '')
    .filter(Boolean)
  return parts.filter((p, i) => parts.indexOf(p) === i).join(', ')
}

function coordinate(value: number, positive: string, negative: string): string {
  return `${value < 0 ? negative : positive}${Math.abs(value).toFixed(6).replace(/0+$/, '').replace(/\.$/, '')}`
}

function joinNotes(...notes: Array<string | null | undefined>): string {
  return notes.map(n => n?.trim()).filter(Boolean).join('\n\n')
}

function by<T, K>(rows: T[], key: (row: T) => K | null | undefined): Map<K, T[]> {
  const map = new Map<K, T[]>()
  for (const row of rows) {
    const k = key(row)
    if (k === null || k === undefined) continue
    const list = map.get(k)
    if (list) list.push(row)
    else map.set(k, [row])
  }
  return map
}

function byCreated<T extends { createdAt: Date, id?: string }>(a: T, b: T): number {
  return a.createdAt.getTime() - b.createdAt.getTime() || String(a.id ?? '').localeCompare(String(b.id ?? ''))
}

function byDate(a: { dateSort: number | null, createdAt: Date }, b: { dateSort: number | null, createdAt: Date }): number {
  return (a.dateSort ?? Number.MAX_SAFE_INTEGER) - (b.dateSort ?? Number.MAX_SAFE_INTEGER) || a.createdAt.getTime() - b.createdAt.getTime()
}

function gedcomToday(now: Date): string {
  return formatGedcomDate({ qualifier: 'exact', start: { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1, day: now.getUTCDate() } })
}

export function writeGedcom(data: GedcomSnapshot, options: GedcomExportOptions): string {
  const now = options.now ?? new Date()
  const { locale } = options
  const words = FILE_WORDS[locale]
  const out = new GedcomWriter()

  const persons = [...data.persons].sort((a, b) => compareByName(a, b) || byCreated(a, b))
  const redacted = new Set(options.includeLiving ? [] : persons.filter(p => p.living).map(p => p.id))
  const families = [...data.families].sort(byCreated)
  const repositories = [...data.repositories].sort((a, b) => a.name.localeCompare(b.name, 'es') || byCreated(a, b))
  const sources = [...data.sources].sort((a, b) => a.title.localeCompare(b.title, 'es') || byCreated(a, b))
  const media = [...data.media].sort(byCreated)

  const personRef = new Map(persons.map((p, i) => [p.id, `@I${i + 1}@`]))
  const familyRef = new Map(families.map((f, i) => [f.id, `@F${i + 1}@`]))
  const repositoryRef = new Map(repositories.map((r, i) => [r.id, `@R${i + 1}@`]))
  const sourceRef = new Map(sources.map((s, i) => [s.id, `@S${i + 1}@`]))
  const mediaRef = new Map(media.map((m, i) => [m.id, `@M${i + 1}@`]))
  /** Media some written record points to; only those get an OBJE record. */
  const usedMedia = new Set<string>()

  const personById = new Map(persons.map(p => [p.id, p]))
  const placeById = new Map(data.places.map(p => [p.id, p]))
  const namesByPerson = by(data.personNames, n => n.personId)
  const participantsByEvent = by(data.eventParticipants, p => p.eventId)
  const eventsByFamily = by(data.events, e => e.familyId)
  const citationsByPerson = by(data.citations, c => c.personId)
  const citationsByEvent = by(data.citations, c => c.eventId)
  const citationsByFamily = by(data.citations, c => c.familyId)
  const mediaByPerson = by(data.mediaLinks, l => l.personId)
  const mediaByEvent = by(data.mediaLinks, l => l.eventId)
  const mediaByFamily = by(data.mediaLinks, l => l.familyId)
  const mediaBySource = by(data.mediaLinks, l => l.sourceId)
  const mediaByCitation = by(data.mediaLinks, l => l.citationId)
  const tasksByPerson = by(data.researchTasks, t => t.personId)
  const childrenByFamily = by(data.familyChildren, c => c.familyId)
  const childOf = by(data.familyChildren, c => c.childId)

  // Individual events by principal, in date order. An event whose principals are exactly a couple
  // (a census, an engagement…) goes on their family instead, so it is not written twice.
  const coupleKey = (ids: string[]) => [...ids].sort().join('|')
  const familyByCouple = new Map(families.filter(f => f.partner1Id && f.partner2Id).map(f => [coupleKey([f.partner1Id!, f.partner2Id!]), f.id]))
  const principalEvents = new Map<string, Array<typeof data.events[number]>>()
  for (const event of data.events) {
    if (event.familyId) continue
    const principals = (participantsByEvent.get(event.id) ?? []).filter(p => p.role === 'principal').map(p => p.personId)
    const familyId = principals.length === 2 ? familyByCouple.get(coupleKey(principals)) : undefined
    if (familyId) {
      eventsByFamily.set(familyId, [...(eventsByFamily.get(familyId) ?? []), event])
      continue
    }
    for (const personId of new Set(principals)) principalEvents.set(personId, [...(principalEvents.get(personId) ?? []), event])
  }
  for (const list of principalEvents.values()) list.sort(byDate)

  function writeObjects(level: number, links: Array<{ mediaId: string }> | undefined) {
    for (const link of links ?? []) {
      const ref = mediaRef.get(link.mediaId)
      if (!ref) continue
      usedMedia.add(link.mediaId)
      out.raw(level, 'OBJE', ref)
    }
  }

  function writeCitations(level: number, citations: Array<typeof data.citations[number]> | undefined) {
    for (const c of [...(citations ?? [])].sort(byCreated)) {
      const ref = sourceRef.get(c.sourceId)
      if (!ref) continue
      out.raw(level, 'SOUR', ref)
      out.text(level + 1, 'PAGE', c.detail)
      const quality = QUALITY[c.quality]
      if (quality) out.raw(level + 1, 'QUAY', quality)
      if (c.transcription?.trim()) {
        out.raw(level + 1, 'DATA')
        out.text(level + 2, 'TEXT', c.transcription)
      }
      out.text(level + 1, 'NOTE', c.notes)
      writeObjects(level + 1, mediaByCitation.get(c.id))
    }
  }

  function writeEvent(event: typeof data.events[number]) {
    const tag = EVENT_TAGS[event.type]
    const place = event.placeId ? placeById.get(event.placeId) : undefined
    const date = formatGedcomDate(event.date as FuzzyDate | null)
    // EVEN carries a descriptor on its line: the unit for military service, the description for
    // «Otro». Other descriptions go into the note.
    const descriptor = event.type === 'other' ? event.description : event.type === 'military' ? event.value : null
    const notes = joinNotes(event.type === 'other' ? null : event.description, event.notes)
    const citations = citationsByEvent.get(event.id)
    const links = mediaByEvent.get(event.id)

    if (tag === 'EVEN') {
      if (descriptor?.trim()) out.text(1, 'EVEN', descriptor)
      else out.raw(1, 'EVEN')
      out.text(2, 'TYPE', event.type === 'other' ? (event.value || enumLabel('eventType', 'other', locale)) : enumLabel('eventType', event.type, locale))
    } else if (event.type === 'occupation' || event.type === 'education') {
      out.text(1, tag, event.value, true)
    } else {
      const empty = !date && !place && !notes && !citations?.length && !links?.length
      out.raw(1, tag, empty ? 'Y' : '')
    }
    if (date) out.raw(2, 'DATE', date)
    if (place) {
      out.text(2, 'PLAC', placeText(place, options.defaultCountry))
      if (place.latitude !== null && place.longitude !== null) {
        out.raw(3, 'MAP')
        out.raw(4, 'LATI', coordinate(place.latitude, 'N', 'S'))
        out.raw(4, 'LONG', coordinate(place.longitude, 'E', 'W'))
      }
    }
    out.text(2, 'NOTE', notes)
    writeCitations(2, citations)
    writeObjects(2, links)
  }

  /** ASSO lines for the people who took part in an event other than as its principal. */
  function writeAssociations(event: typeof data.events[number]) {
    for (const p of participantsByEvent.get(event.id) ?? []) {
      if (p.role === 'principal' || redacted.has(p.personId)) continue
      const associate = personById.get(p.personId)
      const ref = personRef.get(p.personId)
      if (!associate || !ref) continue
      out.raw(1, 'ASSO', ref)
      out.text(2, 'RELA', `${roleLabel(p.role, associate.sex, locale)} (${enumLabel('eventType', event.type, locale)})`)
      out.text(2, 'NOTE', p.note)
    }
  }

  // Family events' associates (witnesses of a marriage…) go on the first partner written.
  const familyAssociationsOf = new Map<string, Array<typeof data.events[number]>>()
  for (const family of families) {
    const holder = [family.partner1Id, family.partner2Id].find(id => id && !redacted.has(id))
    if (!holder || [family.partner1Id, family.partner2Id].some(id => id && redacted.has(id))) continue
    const list = familyAssociationsOf.get(holder) ?? []
    list.push(...(eventsByFamily.get(family.id) ?? []).sort(byDate))
    familyAssociationsOf.set(holder, list)
  }

  out.raw(0, 'HEAD')
  out.raw(1, 'SOUR', 'RAICES')
  out.text(2, 'NAME', 'Raíces')
  out.raw(1, 'DATE', gedcomToday(now))
  out.raw(1, 'SUBM', '@U1@')
  out.raw(1, 'GEDC')
  out.raw(2, 'VERS', '5.5.1')
  out.raw(2, 'FORM', 'LINEAGE-LINKED')
  out.raw(1, 'CHAR', 'UTF-8')
  out.raw(1, 'LANG', words.language)
  out.raw(0, 'SUBM', '', '@U1@')
  out.text(1, 'NAME', 'Raíces')

  for (const person of persons) {
    const ref = personRef.get(person.id)!
    out.raw(0, 'INDI', '', ref)
    const hidden = redacted.has(person.id)

    if (hidden) {
      out.raw(1, 'NAME', `${words.private} //`)
    } else {
      const surnames = [person.surname1, person.surname2].map(s => s.trim()).filter(Boolean)
      out.text(1, 'NAME', `${person.givenNames.trim()} /${surnames.join(' ')}/`.trim(), true)
      out.text(2, 'GIVN', person.givenNames)
      out.text(2, 'SURN', surnames.join(', '))
      out.text(2, 'NICK', person.nickname)
      for (const name of [...(namesByPerson.get(person.id) ?? [])].sort(byCreated)) {
        const alternate = [name.surname1, name.surname2].map(s => s.trim()).filter(Boolean)
        out.text(1, 'NAME', `${name.givenNames.trim()} /${alternate.join(' ')}/`.trim(), true)
        out.text(2, 'GIVN', name.givenNames)
        out.text(2, 'SURN', alternate.join(', '))
        out.text(2, 'TYPE', NAME_TYPES[name.kind])
        out.text(2, 'NOTE', name.note)
      }
    }
    out.raw(1, 'SEX', SEX_TAGS[person.sex])
    // The standard privacy restriction is the closest GEDCOM has to the «Vive» flag.
    if (person.living) out.raw(1, 'RESN', 'privacy')

    if (!hidden) {
      for (const event of principalEvents.get(person.id) ?? []) writeEvent(event)
      // Associates are written once, on the event's first principal.
      for (const event of principalEvents.get(person.id) ?? []) {
        const first = (participantsByEvent.get(event.id) ?? []).find(p => p.role === 'principal')
        if (first?.personId === person.id) writeAssociations(event)
      }
      for (const event of familyAssociationsOf.get(person.id) ?? []) writeAssociations(event)
    }

    for (const link of childOf.get(person.id) ?? []) {
      const familyRefValue = familyRef.get(link.familyId)
      if (!familyRefValue) continue
      out.raw(1, 'FAMC', familyRefValue)
      const pedigree = PEDIGREE[link.relation]
      if (pedigree) out.raw(2, 'PEDI', pedigree)
    }
    for (const family of families) {
      if (family.partner1Id === person.id || family.partner2Id === person.id) out.raw(1, 'FAMS', familyRef.get(family.id)!)
    }

    if (!hidden) {
      out.text(1, 'NOTE', person.notes)
      writeCitations(1, citationsByPerson.get(person.id))
      const photo = person.photoMediaId ? [{ mediaId: person.photoMediaId }] : []
      const linked = (mediaByPerson.get(person.id) ?? []).filter(l => l.mediaId !== person.photoMediaId)
      writeObjects(1, [...photo, ...linked])
      for (const task of [...(tasksByPerson.get(person.id) ?? [])].sort(byCreated)) {
        if (task.status === 'done' || task.status === 'cancelled') continue
        out.text(1, '_TODO', task.title, true)
        out.text(2, 'NOTE', task.details)
      }
    }
  }

  for (const family of families) {
    out.raw(0, 'FAM', '', familyRef.get(family.id)!)
    const partners = [family.partner1Id, family.partner2Id]
      .map(id => (id ? personById.get(id) : undefined))
      .filter(p => p !== undefined)
    // HUSB is the man when there is one; otherwise the partners keep their order.
    if (partners.length === 2 && partners[0]!.sex !== 'male' && partners[1]!.sex === 'male') partners.reverse()
    if (partners.length === 1 && partners[0]!.sex === 'female') out.raw(1, 'WIFE', personRef.get(partners[0]!.id)!)
    else partners.forEach((p, i) => out.raw(1, i === 0 ? 'HUSB' : 'WIFE', personRef.get(p.id)!))

    const kids = [...(childrenByFamily.get(family.id) ?? [])].sort((a, b) => a.sortOrder - b.sortOrder)
    for (const kid of kids) {
      const ref = personRef.get(kid.childId)
      if (ref) out.raw(1, 'CHIL', ref)
    }

    if (partners.some(p => redacted.has(p.id))) continue
    const familyEvents = [...(eventsByFamily.get(family.id) ?? [])].sort(byDate)
    for (const event of familyEvents) writeEvent(event)
    if (family.kind === 'marriage' && !familyEvents.some(e => e.type === 'marriage')) out.raw(1, 'MARR', 'Y')
    out.text(1, 'NOTE', family.notes)
    writeCitations(1, citationsByFamily.get(family.id))
    writeObjects(1, mediaByFamily.get(family.id))
  }

  for (const source of sources) {
    out.raw(0, 'SOUR', '', sourceRef.get(source.id)!)
    out.text(1, 'TITL', source.title, true)
    out.text(1, 'AUTH', source.author)
    const repository = source.repositoryId ? repositoryRef.get(source.repositoryId) : undefined
    if (repository) {
      out.raw(1, 'REPO', repository)
      out.text(2, 'CALN', source.callNumber)
    }
    out.text(1, 'NOTE', joinNotes(
      source.notes,
      !repository && source.callNumber ? `${words.callNumber}: ${source.callNumber}` : null,
      source.coverage ? `${words.years}: ${source.coverage}` : null,
      source.url ? `${words.web}: ${source.url}` : null
    ))
    writeObjects(1, mediaBySource.get(source.id))
  }

  for (const repository of repositories) {
    out.raw(0, 'REPO', '', repositoryRef.get(repository.id)!)
    out.text(1, 'NAME', repository.name, true)
    out.text(1, 'ADDR', repository.address)
    out.text(1, 'PHON', repository.phone)
    out.text(1, 'EMAIL', repository.email)
    out.text(1, 'WWW', repository.url)
    out.text(1, 'NOTE', repository.notes)
  }

  for (const item of media) {
    if (!usedMedia.has(item.id)) continue
    out.raw(0, 'OBJE', '', mediaRef.get(item.id)!)
    out.text(1, 'FILE', item.pathname, true)
    out.text(2, 'FORM', item.pathname.split('.').pop()?.toLowerCase() || 'bin', true)
    if (item.kind === 'photo') out.raw(3, 'TYPE', 'photo')
    out.text(2, 'TITL', item.title)
    out.text(1, 'NOTE', item.description)
  }

  out.raw(0, 'TRLR')
  return out.toString()
}
