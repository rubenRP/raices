/**
 * Domain enums shared by the database schema, API validation and the UI. Their labels, in each
 * language, are in i18n/locales/<lang>/enums.ts (read them with enumLabel() / enumItems()).
 */

export const SEXES = ['male', 'female', 'unknown'] as const
export type Sex = (typeof SEXES)[number]

export const NAME_KINDS = ['variant', 'religious', 'married', 'alias'] as const
export type NameKind = (typeof NAME_KINDS)[number]

export const FAMILY_KINDS = ['marriage', 'partnership', 'unknown'] as const
export type FamilyKind = (typeof FAMILY_KINDS)[number]

export const CHILD_RELATIONS = ['biological', 'adopted', 'foster', 'step', 'unknown'] as const
export type ChildRelation = (typeof CHILD_RELATIONS)[number]

export const EVENT_TYPES = [
  'birth', 'baptism', 'confirmation', 'marriage_banns', 'marriage', 'divorce',
  'death', 'burial', 'occupation', 'residence', 'education', 'military',
  'emigration', 'census', 'will', 'other'
] as const
export type EventType = (typeof EVENT_TYPES)[number]
export const EVENT_TYPE_ICONS: Record<EventType, string> = {
  birth: 'i-lucide-baby',
  baptism: 'i-lucide-droplets',
  confirmation: 'i-lucide-church',
  marriage_banns: 'i-lucide-megaphone',
  marriage: 'i-lucide-heart-handshake',
  divorce: 'i-lucide-heart-crack',
  death: 'i-lucide-cross',
  burial: 'i-lucide-flower-2',
  occupation: 'i-lucide-hammer',
  residence: 'i-lucide-house',
  education: 'i-lucide-graduation-cap',
  military: 'i-lucide-shield',
  emigration: 'i-lucide-ship',
  census: 'i-lucide-clipboard-list',
  will: 'i-lucide-scroll-text',
  other: 'i-lucide-calendar'
}
/** Events that belong to a couple (stored with a family id) rather than to one person. */
export const FAMILY_EVENT_TYPES: readonly EventType[] = ['marriage_banns', 'marriage', 'divorce']

export const PARTICIPANT_ROLES = ['principal', 'father', 'mother', 'godparent', 'witness', 'officiant', 'informant', 'other'] as const
export type ParticipantRole = (typeof PARTICIPANT_ROLES)[number]

export const SOURCE_KINDS = [
  'civil_registry', 'parish_register', 'census', 'cadastre', 'notarial', 'military',
  'judicial', 'newspaper', 'book', 'oral', 'website', 'other'
] as const
export type SourceKind = (typeof SOURCE_KINDS)[number]

export const CITATION_QUALITIES = ['primary', 'secondary', 'questionable', 'unknown'] as const
export type CitationQuality = (typeof CITATION_QUALITIES)[number]

export const MEDIA_KINDS = ['photo', 'certificate', 'document', 'other'] as const
export type MediaKind = (typeof MEDIA_KINDS)[number]

/**
 * The UI no longer offers `in_progress` nor `low`: it shows them as `todo` and `normal`. They stay
 * valid for the tasks saved with them.
 */
export const TASK_STATUSES = ['todo', 'in_progress', 'waiting', 'done', 'cancelled'] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]

export const TASK_PRIORITIES = ['low', 'normal', 'high'] as const
export type TaskPriority = (typeof TASK_PRIORITIES)[number]

/** Data the home page suggests completing for each person. Order is the suggestion order. */
export const COMPLETENESS_CHECKS = ['birth', 'birthPlace', 'father', 'mother', 'death', 'deathPlace', 'occupation', 'source'] as const
export type CompletenessCheck = (typeof COMPLETENESS_CHECKS)[number]

/** Facts that contradict each other or are very unlikely. What cannot be true comes first. */
export const CONSISTENCY_CHECKS = [
  'beforeBirth', 'afterDeath', 'burialBeforeDeath', 'bornAfterChild', 'childAfterDeath', 'livingWithDeath', 'futureDate',
  'parentTooYoung', 'parentTooOld', 'siblingsTooClose', 'marriedTooYoung', 'diedTooOld', 'livingTooOld'
] as const
export type ConsistencyCheck = (typeof CONSISTENCY_CHECKS)[number]

/** What a share link shows: the interactive tree around a person, or that person's page. */
export const SHARE_KINDS = ['tree', 'person'] as const
export type ShareKind = (typeof SHARE_KINDS)[number]

/** Generations the interactive tree can show above, or below, its person. */
export const MAX_TREE_GENERATIONS = 6

/**
 * Relatives the interactive tree can pick out, in sections. The first four are the degrees of
 * kinship of civil law: the steps up to the shared ancestor plus the steps down from it.
 */
export const KIN_SECTIONS = {
  first: ['parents', 'children'],
  second: ['siblings', 'grandparents', 'grandchildren'],
  third: ['unclesAunts', 'niecesNephews', 'greatGrandparents', 'greatGrandchildren'],
  fourth: ['cousins', 'greatUnclesAunts', 'greatNiecesNephews', 'greatGreatGrandparents', 'greatGreatGrandchildren'],
  distant: ['parentsCousins', 'cousinsChildren', 'secondCousins'],
  marriage: ['partners', 'parentsInLaw', 'siblingsInLaw', 'childrenInLaw']
} as const
export type KinSection = keyof typeof KIN_SECTIONS
export type KinGroup = (typeof KIN_SECTIONS)[KinSection][number]
/** Every group, the closest first. */
export const KIN_GROUPS: readonly KinGroup[] = Object.values(KIN_SECTIONS).flat()
