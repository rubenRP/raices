/**
 * Zod schemas for API bodies. Forms in the app reuse them so client and server agree.
 * Custom messages are codes of the `errors` catalog (i18n/locales/<lang>/errors.ts), so the client
 * shows them in the interface language.
 */
import { z } from 'zod'
import {
  CHILD_RELATIONS,
  CITATION_QUALITIES,
  COMPLETENESS_CHECKS,
  CONSISTENCY_CHECKS,
  EVENT_TYPES,
  FAMILY_KINDS,
  MAX_TREE_GENERATIONS,
  MEDIA_KINDS,
  NAME_KINDS,
  PARTICIPANT_ROLES,
  SEXES,
  SHARE_KINDS,
  SOURCE_KINDS,
  TASK_PRIORITIES,
  TASK_STATUSES
} from '../constants/domain'
import { isFuzzyDate, type FuzzyDate } from './dates'
import { MEDIA_PATHNAME } from './media'

const id = z.uuid()
const optionalId = z.uuid().nullable().optional()
/** Optional free text: trims and turns "" into null. Absent stays undefined so PATCH leaves it alone. */
const optionalText = (max = 10_000) => z
  .string()
  .max(max)
  .nullable()
  .optional()
  .transform(v => (v === undefined ? undefined : v === null || v.trim() === '' ? null : v.trim()))
const nameText = z.string().max(200).trim()

export const fuzzyDateSchema = z.custom<FuzzyDate>(isFuzzyDate, { message: 'invalidDate' })
const optionalDate = fuzzyDateSchema.nullable().optional()

/** Not trimmed: spaces are part of a password. */
export const signInSchema = z.object({ password: z.string().max(1000) })

export const personInputSchema = z.object({
  givenNames: nameText.default(''),
  surname1: nameText.default(''),
  surname2: nameText.default(''),
  nickname: optionalText(200),
  sex: z.enum(SEXES).default('unknown'),
  living: z.boolean().default(false),
  notes: optionalText(),
  photoMediaId: optionalId
}).refine(p => (p.givenNames + p.surname1 + p.surname2).trim().length > 0, {
  message: 'nameOrSurnameRequired',
  path: ['givenNames']
})
export type PersonInput = z.input<typeof personInputSchema>

export const personPatchSchema = z.object({
  givenNames: nameText.optional(),
  surname1: nameText.optional(),
  surname2: nameText.optional(),
  nickname: optionalText(200),
  sex: z.enum(SEXES).optional(),
  living: z.boolean().optional(),
  notes: optionalText(),
  photoMediaId: optionalId
})

export const personNameInputSchema = z.object({
  kind: z.enum(NAME_KINDS).default('variant'),
  givenNames: nameText.default(''),
  surname1: nameText.default(''),
  surname2: nameText.default(''),
  note: optionalText(1000)
})

export const RELATIVE_KINDS = ['father', 'mother', 'parent', 'partner', 'child', 'sibling'] as const
export type RelativeKind = (typeof RELATIVE_KINDS)[number]

/** Adds a relative to a person, creating the family links needed. Give either an existing person or a new one. */
export const addRelativeSchema = z.object({
  kind: z.enum(RELATIVE_KINDS),
  existingPersonId: optionalId,
  newPerson: personInputSchema.optional(),
  /** For `child`: the family (couple) the child belongs to. Omit to use or create a single-parent family. */
  familyId: optionalId,
  /** For `father`/`mother`/`parent`: the family the person is a child of. Omit to use their first family. */
  childRelation: z.enum(CHILD_RELATIONS).default('biological'),
  familyKind: z.enum(FAMILY_KINDS).default('marriage')
}).refine(v => !!v.existingPersonId !== !!v.newPerson, {
  message: 'personChoiceRequired',
  path: ['existingPersonId']
})
export type AddRelativeInput = z.input<typeof addRelativeSchema>

export const familyInputSchema = z.object({
  partner1Id: optionalId,
  partner2Id: optionalId,
  kind: z.enum(FAMILY_KINDS).default('marriage'),
  notes: optionalText()
})

export const familyChildInputSchema = z.object({
  childId: id,
  relation: z.enum(CHILD_RELATIONS).default('biological'),
  sortOrder: z.number().int().optional()
})

export const participantInputSchema = z.object({
  personId: id,
  role: z.enum(PARTICIPANT_ROLES).default('principal'),
  note: optionalText(1000)
})

export const eventInputSchema = z.object({
  type: z.enum(EVENT_TYPES),
  value: optionalText(500),
  date: optionalDate,
  placeId: optionalId,
  familyId: optionalId,
  description: optionalText(2000),
  notes: optionalText(),
  participants: z.array(participantInputSchema).max(100).default([])
}).refine(e => e.familyId || e.participants.some(p => p.role === 'principal'), {
  message: 'eventNeedsPrincipal',
  path: ['participants']
})
export type EventInput = z.input<typeof eventInputSchema>

export const placeInputSchema = z.object({
  name: z.string().trim().min(1, 'nameRequired').max(300),
  parish: optionalText(300),
  municipality: optionalText(300),
  province: optionalText(300),
  country: z.string().trim().max(200).default(''),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  notes: optionalText()
})

export const repositoryInputSchema = z.object({
  name: z.string().trim().min(1, 'nameRequired').max(300),
  address: optionalText(500),
  phone: optionalText(100),
  email: optionalText(200),
  url: optionalText(1000),
  notes: optionalText()
})

export const sourceInputSchema = z.object({
  title: z.string().trim().min(1, 'titleRequired').max(500),
  kind: z.enum(SOURCE_KINDS).default('other'),
  repositoryId: optionalId,
  author: optionalText(300),
  callNumber: optionalText(300),
  coverage: optionalText(200),
  url: optionalText(1000),
  notes: optionalText()
})

export const citationInputSchema = z.object({
  sourceId: id,
  detail: optionalText(500),
  transcription: optionalText(50_000),
  quality: z.enum(CITATION_QUALITIES).default('unknown'),
  personId: optionalId,
  eventId: optionalId,
  familyId: optionalId,
  notes: optionalText()
}).refine(c => [c.personId, c.eventId, c.familyId].filter(Boolean).length === 1, {
  message: 'citationTargetRequired',
  path: ['personId']
})

const fraction = z.number().min(0, 'invalidRegion').max(1, 'invalidRegion')
/** See MediaRegion. The margin is for rounding. */
export const mediaRegionSchema = z.object({
  x: fraction,
  y: fraction,
  width: fraction.positive('invalidRegion'),
  height: fraction.positive('invalidRegion')
}).refine(r => r.x + r.width <= 1.0001 && r.y + r.height <= 1.0001, { message: 'invalidRegion' })

export const mediaLinkTargetSchema = z.object({
  personId: optionalId,
  eventId: optionalId,
  familyId: optionalId,
  sourceId: optionalId,
  citationId: optionalId,
  /** Marks where the person is in the photo; null removes the mark, absent leaves it as it is. */
  region: mediaRegionSchema.nullable().optional()
}).refine(l => [l.personId, l.eventId, l.familyId, l.sourceId, l.citationId].filter(Boolean).length === 1, {
  message: 'linkSingleTarget'
}).refine(l => !l.region || !!l.personId, { message: 'invalidRegion', path: ['region'] })
export type MediaLinkTarget = z.input<typeof mediaLinkTargetSchema>

export const mediaInputSchema = z.object({
  pathname: z.string().regex(MEDIA_PATHNAME, 'invalidPath'),
  contentType: z.string().min(1).max(200),
  size: z.number().int().min(0),
  kind: z.enum(MEDIA_KINDS).default('photo'),
  title: z.string().trim().max(500).default(''),
  description: optionalText(),
  date: optionalDate,
  placeId: optionalId,
  links: z.array(mediaLinkTargetSchema).max(50).default([])
})

export const mediaPatchSchema = z.object({
  kind: z.enum(MEDIA_KINDS).optional(),
  title: z.string().trim().max(500).optional(),
  description: optionalText(),
  date: optionalDate,
  placeId: optionalId
})

export const taskInputSchema = z.object({
  title: z.string().trim().min(1, 'titleRequired').max(500),
  details: optionalText(),
  status: z.enum(TASK_STATUSES).default('todo'),
  priority: z.enum(TASK_PRIORITIES).default('normal'),
  personId: optionalId,
  repositoryId: optionalId,
  sourceId: optionalId,
  dueDate: z.iso.date().nullable().optional(),
  result: optionalText()
})

export const settingsSchema = z.object({
  homePersonId: id.nullable().optional(),
  defaultCountry: z.string().trim().max(200).nullable().optional()
})

/**
 * PATCH variant of an object schema: every field optional and defaults dropped, so a partial
 * update never resets fields the client did not send (zod's own `.partial()` keeps defaults).
 */
function patchOf<T extends z.ZodRawShape>(schema: z.ZodObject<T>) {
  const shape = Object.fromEntries(
    Object.entries(schema.shape).map(([key, field]) => {
      const inner = field instanceof z.ZodDefault ? field.unwrap() : field
      return [key, (inner as z.ZodType).optional()]
    })
  )
  return z.object(shape) as unknown as ReturnType<z.ZodObject<T>['partial']>
}

export const placePatchSchema = patchOf(placeInputSchema)

/** A geocoder suggestion picked in the place selector, saved (or matched) in one click. */
export const placeImportSchema = z.object({
  ref: z.string().trim().max(200).regex(/^(cartociudad:[A-Za-z_]+:[\w.-]+|photon:[NWR]\d+)$/, 'invalidPlaceRef'),
  name: z.string().trim().min(1).max(300),
  municipality: optionalText(300),
  province: optionalText(300),
  country: z.string().trim().min(1).max(200),
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable()
})
export const repositoryPatchSchema = patchOf(repositoryInputSchema)
export const sourcePatchSchema = patchOf(sourceInputSchema)
export const taskPatchSchema = patchOf(taskInputSchema)
export const familyPatchSchema = patchOf(familyInputSchema)
export const citationPatchSchema = z.object({
  sourceId: id.optional(),
  detail: optionalText(500),
  transcription: optionalText(50_000),
  quality: z.enum(CITATION_QUALITIES).optional(),
  notes: optionalText()
})
export const personNamePatchSchema = patchOf(personNameInputSchema)

/** Skip (or restore) one completeness check of a person. */
export const skipCheckSchema = z.object({
  personId: id,
  check: z.enum(COMPLETENESS_CHECKS)
})

/** Says that what a warning points out is right (or takes that back). */
export const dismissedWarningSchema = z.object({
  personId: id,
  check: z.enum(CONSISTENCY_CHECKS),
  /** See warningSubject(). */
  subjectId: id
})

const generations = z.number().int().min(1).max(MAX_TREE_GENERATIONS)

/** A new share link. Whatever it leaves out (living people, files, notes) stays private. */
export const shareLinkInputSchema = z.object({
  kind: z.enum(SHARE_KINDS),
  personId: id,
  /** Only for trees. */
  up: generations.default(3),
  down: generations.default(2),
  includeLiving: z.boolean().default(false),
  includeMedia: z.boolean().default(false),
  includeNotes: z.boolean().default(false)
})
export type ShareLinkInput = z.input<typeof shareLinkInputSchema>
