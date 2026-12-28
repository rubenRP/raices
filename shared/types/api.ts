/** Shapes returned by the API. Dates are ISO strings once serialized to JSON. */
import type {
  ChildRelation,
  CitationQuality,
  CompletenessCheck,
  ConsistencyCheck,
  EventType,
  FamilyKind,
  MediaKind,
  NameKind,
  ParticipantRole,
  Sex,
  ShareKind,
  SourceKind,
  TaskPriority,
  TaskStatus
} from '../constants/domain'
import type { FuzzyDate } from '../utils/dates'
import type { MediaRegion } from '../utils/regions'

export interface VitalSummary {
  type: EventType
  date: FuzzyDate | null
  placeName: string | null
}

export interface PersonSummary {
  id: string
  givenNames: string
  surname1: string
  surname2: string
  nickname: string | null
  sex: Sex
  living: boolean
  photoMediaId: string | null
  /** The square of the profile photo that shows the person, if it is marked. */
  photoRegion: MediaRegion | null
  /** Birth, or baptism when there is no birth. */
  birth: VitalSummary | null
  /** Death, or burial when there is no death. */
  death: VitalSummary | null
  /** Latest known occupation. */
  occupation: string | null
}

/** A person in the list behind the pickers and the search. Share links never get `otherNames`. */
export interface PersonListItem extends PersonSummary {
  /** Spellings, married names and nicknames other records give them. */
  otherNames: string[]
}

export interface Person extends PersonSummary {
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface PersonName {
  id: string
  personId: string
  kind: NameKind
  givenNames: string
  surname1: string
  surname2: string
  note: string | null
}

export interface PlaceRef {
  id: string
  name: string
  municipality: string | null
  province: string | null
  latitude: number | null
  longitude: number | null
}

export interface Place extends PlaceRef {
  parish: string | null
  country: string
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface PlaceWithCounts extends Place {
  eventCount: number
}

/** Where a place suggestion comes from: CartoCiudad (Spain, IGN) or Photon (OpenStreetMap, worldwide). */
export type PlaceSuggestionSource = 'cartociudad' | 'photon'

/** Kinds of geocoder suggestion the app words itself; landmarks keep the word from their name. */
export const PLACE_SUGGESTION_KINDS = ['village', 'municipality', 'province', 'locality', 'district', 'county', 'region', 'country', 'place'] as const
export type PlaceSuggestionKind = (typeof PLACE_SUGGESTION_KINDS)[number]

/** A place found by the geocoders, ready to be saved as a place in one click. */
export interface PlaceSuggestion {
  /** Provider reference, e.g. "cartociudad:poblacion:700000472" or "photon:R342022". */
  ref: string
  source: PlaceSuggestionSource
  /** Kind of place in the request's language ("Municipio" / "Municipality"), or the landmark word of a Spanish name ("Iglesia"). */
  kind: string
  name: string
  municipality: string | null
  province: string | null
  country: string
  /** Extra context, e.g. the full address of a landmark. */
  detail: string | null
  /** Null when the provider only gives coordinates on a second lookup (CartoCiudad). */
  latitude: number | null
  longitude: number | null
}

export interface EventParticipant {
  id: string
  personId: string
  role: ParticipantRole
  note: string | null
  name: string
}

export interface EventView {
  id: string
  type: EventType
  value: string | null
  date: FuzzyDate | null
  dateSort: number | null
  placeId: string | null
  place: PlaceRef | null
  familyId: string | null
  /** Partners of the family, for couple events. */
  familyPartnerIds: string[]
  description: string | null
  notes: string | null
  participants: EventParticipant[]
  citationCount: number
  mediaCount: number
}

export interface ChildLink {
  person: PersonSummary
  relation: ChildRelation
  sortOrder: number
}

export interface FamilyView {
  id: string
  kind: FamilyKind
  notes: string | null
  partner1: PersonSummary | null
  partner2: PersonSummary | null
  children: ChildLink[]
}

export interface Repository {
  id: string
  name: string
  address: string | null
  phone: string | null
  email: string | null
  url: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface Source {
  id: string
  title: string
  kind: SourceKind
  repositoryId: string | null
  author: string | null
  callNumber: string | null
  coverage: string | null
  url: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface SourceWithRepository extends Source {
  repositoryName: string | null
  citationCount: number
}

export interface CitationView {
  id: string
  sourceId: string
  sourceTitle: string
  sourceKind: SourceKind
  detail: string | null
  transcription: string | null
  quality: CitationQuality
  personId: string | null
  eventId: string | null
  familyId: string | null
  /** Short description of what the citation supports, e.g. "Bautismo de Manuel García". */
  targetLabel: string
  notes: string | null
  createdAt: string
}

export interface MediaLink {
  id: string
  personId: string | null
  eventId: string | null
  familyId: string | null
  sourceId: string | null
  citationId: string | null
  label: string
  /** For a person: the square of the photo that shows them, if it is marked. */
  region: MediaRegion | null
}

/** A file as the screens show it. */
export interface MediaView {
  id: string
  kind: MediaKind
  title: string
  description: string | null
  contentType: string
  size: number
  date: FuzzyDate | null
  placeId: string | null
  placeName: string | null
  createdAt: string
  /** Same-origin URL that streams the file after checking the session, or the share link. */
  url: string
  links: MediaLink[]
}

export interface MediaItem extends MediaView {
  pathname: string
}

export interface ResearchTask {
  id: string
  title: string
  details: string | null
  status: TaskStatus
  priority: TaskPriority
  personId: string | null
  personName: string | null
  repositoryId: string | null
  repositoryName: string | null
  sourceId: string | null
  sourceTitle: string | null
  dueDate: string | null
  result: string | null
  completedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface PersonDetail {
  person: Person
  names: PersonName[]
  /** Families the person is a child of (usually one; more with adoption or foster care). */
  parentFamilies: Array<FamilyView & { relation: ChildRelation }>
  /** Families the person is a partner in, one per partner. */
  families: FamilyView[]
  events: EventView[]
  citations: CitationView[]
  media: MediaItem[]
  tasks: ResearchTask[]
}

/** Light-weight whole-tree data for the charts. */
export interface GraphFamily {
  id: string
  kind: FamilyKind
  partner1Id: string | null
  partner2Id: string | null
  children: Array<{ childId: string, relation: ChildRelation, sortOrder: number }>
}

export interface Graph {
  persons: PersonSummary[]
  families: GraphFamily[]
}

export interface Stats {
  persons: number
  families: number
  events: number
  sources: number
  media: number
  openTasks: number
  surnames: Array<{ surname: string, count: number }>
  earliestYear: number | null
  recentPersons: PersonSummary[]
}

export interface PersonCompleteness {
  person: PersonSummary
  /** Kinship to the home person («persona raíz», «padre», «bisabuela materna»), for ancestors. */
  relation: string | null
  /** Checks met and checks that apply (skipped ones excluded). */
  done: number
  total: number
  /** Checks still to complete, in suggestion order. */
  pending: CompletenessCheck[]
}

export interface Completeness {
  done: number
  total: number
  /** People with something to complete: the home person and their ancestors first. */
  persons: PersonCompleteness[]
  /** Checks the user chose to skip that are still unmet. */
  skipped: Array<{ person: PersonSummary, check: CompletenessCheck }>
}

/** Two facts about a person that do not add up (see shared/utils/consistency.ts). */
export interface ConsistencyWarning {
  check: ConsistencyCheck
  person: PersonSummary
  /** The person's fact that does not fit. */
  event: { id: string, type: EventType, date: FuzzyDate | null, role: ParticipantRole }
  /** What it clashes with: another fact of the person's, or the birth of `other`. */
  against: { type: EventType, date: FuzzyDate } | null
  /** The child, or the older sibling, in the warnings about two people. */
  other: PersonSummary | null
  /** Whole years: the most the dates allow when too young, the least when too old. */
  age: number | null
}

export interface Consistency {
  /** Grouped by person: the home person and their ancestors first. */
  warnings: ConsistencyWarning[]
  /** Those the user said are right. */
  dismissed: ConsistencyWarning[]
}

export interface AppSettings {
  homePersonId: string | null
  /** Country of places entered without one; null until set (see `resolveDefaultCountry`). */
  defaultCountry: string | null
}

/** A link that shows a tree or a person's page without signing in. */
export interface ShareLink {
  id: string
  /** Secret part of the URL, /share/<token>. */
  token: string
  kind: ShareKind
  personId: string
  personName: string
  /** Generations above and below the person; null unless it is a tree. */
  up: number | null
  down: number | null
  includeLiving: boolean
  includeMedia: boolean
  includeNotes: boolean
  createdAt: string
}

/** What a share link shows of a tree: only the people drawn in it. */
export interface SharedTree {
  kind: 'tree'
  personId: string
  /** Null when the person at the centre is hidden for being alive. */
  personName: string | null
  up: number
  down: number
  graph: Graph
}

/** What a share link shows of a person's page: the same as the page, less the research tasks. */
export interface SharedPerson extends Omit<PersonDetail, 'person' | 'media' | 'tasks'> {
  kind: 'person'
  person: PersonSummary & { notes: string | null }
  media: MediaView[]
}

export type SharedView = SharedTree | SharedPerson

/** What a GEDCOM import added, or would add on a dry run. */
export interface GedcomImportSummary {
  persons: number
  /** People marked as living because they were born in the last century with no death on record. */
  living: number
  families: number
  events: number
  sources: number
  repositories: number
  citations: number
  newPlaces: number
  reusedPlaces: number
  tasks: number
  /** Links to files already stored in Raíces (GEDCOM files carry only file names). */
  mediaLinks: number
  warnings: GedcomWarning[]
}

export const GEDCOM_WARNING_CODES = [
  'unreadableLines', 'recordsSkipped', 'mediaWithoutPath', 'citationsToMissingSources', 'unparsedDates',
  'personDataSkipped', 'familyDataSkipped', 'emptyFamilies', 'cyclicLinks', 'relationsWithoutEvent',
  'mediaNotImported'
] as const
export type GedcomWarningCode = (typeof GEDCOM_WARNING_CODES)[number]

/**
 * Something the import left out or changed, worded by the client (settings.gedcom.warnings.<code>).
 * `count` is how many times it happened; `params` fill the message (a GEDCOM tag, line numbers…).
 */
export interface GedcomWarning {
  code: GedcomWarningCode
  params: Record<string, string>
  count: number
}

/* --------------------------------- search --------------------------------- */

/** The first matches of one kind and how many there are in all. */
export interface SearchHits<T> {
  items: T[]
  total: number
}

export interface PlaceHit extends Pick<Place, 'id' | 'name' | 'parish' | 'municipality' | 'province' | 'country'> {
  /** Part of the notes, when the match is there. */
  excerpt: string | null
}

export interface SourceHit extends Pick<SourceWithRepository, 'id' | 'title' | 'kind' | 'author' | 'callNumber' | 'coverage' | 'repositoryName'> {
  /** Part of the notes, when the match is there. */
  excerpt: string | null
}

export interface CitationHit extends Pick<CitationView, 'id' | 'sourceId' | 'sourceTitle' | 'detail' | 'targetLabel'> {
  /** Part of the transcription or the notes where the match is; null when it is in `detail`. */
  excerpt: string | null
}

/** What GET /api/search finds besides people, whom the client searches on its own. */
export interface SearchResults {
  places: SearchHits<PlaceHit>
  sources: SearchHits<SourceHit>
  citations: SearchHits<CitationHit>
}
