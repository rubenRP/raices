/**
 * Database schema (source of truth). After changing it, run `npm run db:generate` to write a
 * migration into `drizzle/`.
 *
 * The model follows GEDCOM loosely: people belong to families (a couple, or a single parent) as
 * partners or as children, and everything that happened is an event with participants.
 */
import { relations, sql } from 'drizzle-orm'
import {
  type AnyPgColumn,
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from 'drizzle-orm/pg-core'
import {
  CHILD_RELATIONS,
  CITATION_QUALITIES,
  EVENT_TYPES,
  FAMILY_KINDS,
  MEDIA_KINDS,
  NAME_KINDS,
  PARTICIPANT_ROLES,
  SEXES,
  SHARE_KINDS,
  SOURCE_KINDS,
  TASK_PRIORITIES,
  TASK_STATUSES
} from '../../shared/constants/domain'
import type { FuzzyDate } from '../../shared/utils/dates'
import type { MediaRegion } from '../../shared/utils/regions'

export const sexEnum = pgEnum('sex', SEXES)
export const nameKindEnum = pgEnum('name_kind', NAME_KINDS)
export const familyKindEnum = pgEnum('family_kind', FAMILY_KINDS)
export const childRelationEnum = pgEnum('child_relation', CHILD_RELATIONS)
export const eventTypeEnum = pgEnum('event_type', EVENT_TYPES)
export const participantRoleEnum = pgEnum('participant_role', PARTICIPANT_ROLES)
export const sourceKindEnum = pgEnum('source_kind', SOURCE_KINDS)
export const citationQualityEnum = pgEnum('citation_quality', CITATION_QUALITIES)
export const mediaKindEnum = pgEnum('media_kind', MEDIA_KINDS)
export const taskStatusEnum = pgEnum('task_status', TASK_STATUSES)
export const taskPriorityEnum = pgEnum('task_priority', TASK_PRIORITIES)
export const shareKindEnum = pgEnum('share_kind', SHARE_KINDS)

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date())
}

export const persons = pgTable('persons', {
  id: uuid('id').primaryKey().defaultRandom(),
  givenNames: text('given_names').notNull().default(''),
  surname1: text('surname1').notNull().default(''),
  surname2: text('surname2').notNull().default(''),
  nickname: text('nickname'),
  sex: sexEnum('sex').notNull().default('unknown'),
  // Display, completeness, and whom the GEDCOM export and the share links hide; see «Living people»
  // in the README before sharing data in any other way.
  living: boolean('living').notNull().default(false),
  notes: text('notes'),
  /** Profile photo. Only ever set by hand: most old photos show several people. */
  photoMediaId: uuid('photo_media_id').references((): AnyPgColumn => media.id, { onDelete: 'set null' }),
  ...timestamps
}, t => [index('persons_surname_idx').on(t.surname1, t.surname2)])

export const personNames = pgTable('person_names', {
  id: uuid('id').primaryKey().defaultRandom(),
  personId: uuid('person_id').notNull().references(() => persons.id, { onDelete: 'cascade' }),
  kind: nameKindEnum('kind').notNull().default('variant'),
  givenNames: text('given_names').notNull().default(''),
  surname1: text('surname1').notNull().default(''),
  surname2: text('surname2').notNull().default(''),
  note: text('note'),
  createdAt: timestamps.createdAt
}, t => [index('person_names_person_idx').on(t.personId)])

export const places = pgTable('places', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  /** Parish (parroquia) when it differs from the place name, e.g. an annex of another parish. */
  parish: text('parish'),
  municipality: text('municipality'),
  province: text('province'),
  country: text('country').notNull().default('España'),
  latitude: doublePrecision('latitude'),
  longitude: doublePrecision('longitude'),
  notes: text('notes'),
  ...timestamps
})

export const families = pgTable('families', {
  id: uuid('id').primaryKey().defaultRandom(),
  partner1Id: uuid('partner1_id').references(() => persons.id, { onDelete: 'set null' }),
  partner2Id: uuid('partner2_id').references(() => persons.id, { onDelete: 'set null' }),
  kind: familyKindEnum('kind').notNull().default('marriage'),
  notes: text('notes'),
  ...timestamps
}, t => [
  index('families_partner1_idx').on(t.partner1Id),
  index('families_partner2_idx').on(t.partner2Id),
  check('families_distinct_partners', sql`${t.partner1Id} is null or ${t.partner2Id} is null or ${t.partner1Id} <> ${t.partner2Id}`)
])

export const familyChildren = pgTable('family_children', {
  familyId: uuid('family_id').notNull().references(() => families.id, { onDelete: 'cascade' }),
  childId: uuid('child_id').notNull().references(() => persons.id, { onDelete: 'cascade' }),
  relation: childRelationEnum('relation').notNull().default('biological'),
  sortOrder: integer('sort_order').notNull().default(0)
}, t => [
  primaryKey({ columns: [t.familyId, t.childId] }),
  index('family_children_child_idx').on(t.childId)
])

export const events = pgTable('events', {
  id: uuid('id').primaryKey().defaultRandom(),
  type: eventTypeEnum('type').notNull(),
  /** Free value for some types: the trade for `occupation`, the title for `other`… */
  value: text('value'),
  date: jsonb('date').$type<FuzzyDate>(),
  /** Derived from `date` (see fuzzyDateSortKey) so events can be ordered in SQL. */
  dateSort: integer('date_sort'),
  placeId: uuid('place_id').references(() => places.id, { onDelete: 'set null' }),
  /** Set for couple events (marriage, banns, divorce). */
  familyId: uuid('family_id').references(() => families.id, { onDelete: 'cascade' }),
  description: text('description'),
  notes: text('notes'),
  ...timestamps
}, t => [
  index('events_family_idx').on(t.familyId),
  index('events_place_idx').on(t.placeId),
  index('events_sort_idx').on(t.dateSort)
])

export const eventParticipants = pgTable('event_participants', {
  id: uuid('id').primaryKey().defaultRandom(),
  eventId: uuid('event_id').notNull().references(() => events.id, { onDelete: 'cascade' }),
  personId: uuid('person_id').notNull().references(() => persons.id, { onDelete: 'cascade' }),
  role: participantRoleEnum('role').notNull().default('principal'),
  note: text('note')
}, t => [
  uniqueIndex('event_participants_unique').on(t.eventId, t.personId, t.role),
  index('event_participants_person_idx').on(t.personId)
])

export const repositories = pgTable('repositories', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  address: text('address'),
  phone: text('phone'),
  email: text('email'),
  url: text('url'),
  notes: text('notes'),
  ...timestamps
})

export const sources = pgTable('sources', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  kind: sourceKindEnum('kind').notNull().default('other'),
  repositoryId: uuid('repository_id').references(() => repositories.id, { onDelete: 'set null' }),
  author: text('author'),
  /** Archive reference (signatura), e.g. "Libro 3 de bautismos". */
  callNumber: text('call_number'),
  /** Years the source covers, as free text: "1730–1851". */
  coverage: text('coverage'),
  url: text('url'),
  notes: text('notes'),
  ...timestamps
})

export const citations = pgTable('citations', {
  id: uuid('id').primaryKey().defaultRandom(),
  sourceId: uuid('source_id').notNull().references(() => sources.id, { onDelete: 'cascade' }),
  /** Where in the source: "folio 45v, nº 12". */
  detail: text('detail'),
  transcription: text('transcription'),
  quality: citationQualityEnum('quality').notNull().default('unknown'),
  personId: uuid('person_id').references(() => persons.id, { onDelete: 'cascade' }),
  eventId: uuid('event_id').references(() => events.id, { onDelete: 'cascade' }),
  familyId: uuid('family_id').references(() => families.id, { onDelete: 'cascade' }),
  notes: text('notes'),
  ...timestamps
}, t => [
  index('citations_source_idx').on(t.sourceId),
  index('citations_person_idx').on(t.personId),
  index('citations_event_idx').on(t.eventId),
  check('citations_one_target', sql`num_nonnulls(${t.personId}, ${t.eventId}, ${t.familyId}) = 1`)
])

export const media = pgTable('media', {
  id: uuid('id').primaryKey().defaultRandom(),
  kind: mediaKindEnum('kind').notNull().default('photo'),
  title: text('title').notNull().default(''),
  description: text('description'),
  /** Blob pathname (Vercel Blob) or key under .data/uploads: media/<sha256>.<ext> (see shared/utils/media.ts). */
  pathname: text('pathname').notNull(),
  contentType: text('content_type').notNull(),
  size: integer('size').notNull().default(0),
  date: jsonb('date').$type<FuzzyDate>(),
  dateSort: integer('date_sort'),
  placeId: uuid('place_id').references(() => places.id, { onDelete: 'set null' }),
  ...timestamps
}, t => [uniqueIndex('media_pathname_idx').on(t.pathname)])

export const mediaLinks = pgTable('media_links', {
  id: uuid('id').primaryKey().defaultRandom(),
  mediaId: uuid('media_id').notNull().references(() => media.id, { onDelete: 'cascade' }),
  personId: uuid('person_id').references(() => persons.id, { onDelete: 'cascade' }),
  eventId: uuid('event_id').references(() => events.id, { onDelete: 'cascade' }),
  familyId: uuid('family_id').references(() => families.id, { onDelete: 'cascade' }),
  sourceId: uuid('source_id').references(() => sources.id, { onDelete: 'cascade' }),
  citationId: uuid('citation_id').references(() => citations.id, { onDelete: 'cascade' }),
  /** For a person: the square of the photo that shows them. */
  region: jsonb('region').$type<MediaRegion>(),
  createdAt: timestamps.createdAt
}, t => [
  index('media_links_media_idx').on(t.mediaId),
  index('media_links_person_idx').on(t.personId),
  check('media_links_one_target', sql`num_nonnulls(${t.personId}, ${t.eventId}, ${t.familyId}, ${t.sourceId}, ${t.citationId}) = 1`),
  check('media_links_region_of_person', sql`${t.region} is null or ${t.personId} is not null`)
])

export const researchTasks = pgTable('research_tasks', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  details: text('details'),
  status: taskStatusEnum('status').notNull().default('todo'),
  priority: taskPriorityEnum('priority').notNull().default('normal'),
  personId: uuid('person_id').references(() => persons.id, { onDelete: 'set null' }),
  repositoryId: uuid('repository_id').references(() => repositories.id, { onDelete: 'set null' }),
  sourceId: uuid('source_id').references(() => sources.id, { onDelete: 'set null' }),
  /** ISO date (YYYY-MM-DD). */
  dueDate: text('due_date'),
  result: text('result'),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  ...timestamps
}, t => [index('research_tasks_status_idx').on(t.status)])

/** Key/value app settings, e.g. the home person the trees start from. */
export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: timestamps.updatedAt
})

/**
 * Completeness checks the user chose to skip for a person («no lo sé», «no lo voy a investigar»),
 * so the home page stops suggesting them. Check names: COMPLETENESS_CHECKS.
 */
export const skippedChecks = pgTable('skipped_checks', {
  personId: uuid('person_id').notNull().references(() => persons.id, { onDelete: 'cascade' }),
  check: text('check_name').notNull(),
  createdAt: timestamps.createdAt
}, t => [primaryKey({ columns: [t.personId, t.check] })])

/**
 * Consistency warnings the user said are right, so they are not shown again. Check names:
 * CONSISTENCY_CHECKS.
 */
export const dismissedWarnings = pgTable('dismissed_warnings', {
  personId: uuid('person_id').notNull().references(() => persons.id, { onDelete: 'cascade' }),
  check: text('check_name').notNull(),
  /** The event or the other person the warning is about (see warningSubject()). No foreign key: it can be either. */
  subjectId: uuid('subject_id').notNull(),
  createdAt: timestamps.createdAt
}, t => [primaryKey({ columns: [t.personId, t.check, t.subjectId] })])

/**
 * Links that show a tree or a person's page, read-only, to whoever has them, without signing in.
 * What they show is worked out on every visit (server/services/shares.ts), so it follows later edits.
 */
export const shareLinks = pgTable('share_links', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** Secret part of the URL: whoever has it gets in. */
  token: text('token').notNull(),
  kind: shareKindEnum('kind').notNull(),
  /** The person at the centre of the tree, or whose page it is. */
  personId: uuid('person_id').notNull().references(() => persons.id, { onDelete: 'cascade' }),
  /** Generations above and below the person. Only for trees. */
  up: integer('up'),
  down: integer('down'),
  includeLiving: boolean('include_living').notNull().default(false),
  includeMedia: boolean('include_media').notNull().default(false),
  includeNotes: boolean('include_notes').notNull().default(false),
  createdAt: timestamps.createdAt
}, t => [uniqueIndex('share_links_token_idx').on(t.token)])

/** Wrong passwords of the last minutes, to slow down whoever is guessing (server/services/sign-in.ts). */
export const signInAttempts = pgTable('sign_in_attempts', {
  id: uuid('id').primaryKey().defaultRandom(),
  address: text('address').notNull(),
  createdAt: timestamps.createdAt
}, t => [index('sign_in_attempts_created_at_idx').on(t.createdAt)])

export const personsRelations = relations(persons, ({ many, one }) => ({
  names: many(personNames),
  photo: one(media, { fields: [persons.photoMediaId], references: [media.id] })
}))

export const personNamesRelations = relations(personNames, ({ one }) => ({
  person: one(persons, { fields: [personNames.personId], references: [persons.id] })
}))
