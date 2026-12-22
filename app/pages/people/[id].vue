<script setup lang="ts">
import { COMPLETENESS_CHECKS, EVENT_TYPE_ICONS, type ChildRelation, type CompletenessCheck, type EventType, type FamilyKind, type Sex } from '#shared/constants/domain'
import type { ChildLink, EventView, FamilyView, Person, PersonDetail } from '#shared/types/api'
import { formatFuzzyDate } from '#shared/utils/dates'
import { lifeSpan, vitalLine } from '#shared/utils/format'
import { enumLabel } from '#shared/utils/labels'
import { displayName, surnames } from '#shared/utils/names'

type RelativeMode = 'father' | 'mother' | 'parent' | 'partner' | 'child' | 'setPartner'
type ParentFamily = PersonDetail['parentFamilies'][number]

const route = useRoute()
const api = useApi()
const notify = useNotify()
const { t } = useI18n()
const toErrorText = useErrorMessage()
const confirm = useConfirm()
const { settings, setHomePerson } = useAppSettings()

const id = computed(() => String(route.params.id))
const { data: detail, pending, error, refresh } = useApiData<PersonDetail | null>(
  () => `person-${id.value}`,
  () => `/api/persons/${id.value}`,
  () => null
)

const person = computed(() => detail.value?.person ?? null)
const loadError = computed(() => (error.value ? toErrorText(error.value) : ''))
const isHome = computed(() => settings.value.homePersonId === id.value)
const title = computed(() => (person.value ? displayName(person.value) : t('common.person')))
/** The heading sets both surnames in italics, after the given names in roman. */
const nameParts = computed(() => {
  const p = person.value
  if (!p) return { main: '', last: '' }
  const main = p.givenNames.trim()
  const last = surnames(p)
  if (!main && !last) return { main: title.value, last: '' }
  return { main, last: main && last ? ` ${last}` : last }
})

/** Refetch this person and the shared lists (charts, pickers) after any change. */
async function changed() {
  await Promise.all([refresh(), invalidateTree()])
}

/* --------------------------------- header -------------------------------- */

const editing = ref(false)

async function saved(_person: Person) {
  editing.value = false
  await changed()
}

/** «Bautizada 12 mar 1890, Astorga»: the verb agrees with the person's sex in Spanish. */
function vitalText(verb: 'baptized' | 'born' | 'buried' | 'died', sex: Sex, vital: string) {
  return t(`people.detail.${verb}.${sex}`, { vital }).trim()
}

const birthLine = computed(() => {
  const p = person.value
  if (!p?.birth) return null
  return { icon: EVENT_TYPE_ICONS[p.birth.type], text: vitalText(p.birth.type === 'baptism' ? 'baptized' : 'born', p.sex, vitalLine(p.birth)) }
})
const deathLine = computed(() => {
  const p = person.value
  if (!p?.death) return null
  return { icon: EVENT_TYPE_ICONS[p.death.type], text: vitalText(p.death.type === 'burial' ? 'buried' : 'died', p.sex, vitalLine(p.death)) }
})

async function toggleHome() {
  try {
    await setHomePerson(isHome.value ? null : id.value)
    notify.success(isHome.value ? t('people.detail.homeSet', { name: title.value }) : t('people.detail.homeCleared'))
  } catch (error) {
    notify.error(error)
  }
}

async function removePerson() {
  const ok = await confirm({
    title: t('people.detail.deleteTitle', { name: title.value }),
    description: t('people.detail.deleteDescription')
  })
  if (!ok) return
  try {
    await api(`/api/persons/${id.value}`, { method: 'DELETE' })
    if (isHome.value) await setHomePerson(null)
    await invalidateTree()
    notify.success(t('people.detail.deleted'))
    await navigateTo('/people')
  } catch (error) {
    notify.error(error, t('common.deleteFailed'))
  }
}

const moreActions = computed(() => [[
  { label: t('people.detail.viewInTree'), icon: 'i-lucide-network', to: `/tree?person=${id.value}` },
  { label: t('people.detail.viewInFan'), icon: 'i-lucide-chart-pie', to: `/tree/fan?person=${id.value}` },
  { label: isHome.value ? t('people.detail.unsetHome') : t('people.detail.setHome'), icon: 'i-lucide-house', onSelect: toggleHome }
], [
  { label: t('people.detail.deletePerson'), icon: 'i-lucide-trash-2', color: 'error' as const, onSelect: removePerson }
]])

/* -------------------------------- relatives ------------------------------- */

const relative = reactive({
  open: false,
  mode: 'father' as RelativeMode,
  familyId: null as string | null,
  familySlot: null as 'partner1Id' | 'partner2Id' | null,
  childRelation: 'biological' as ChildRelation,
  prefill: {} as { givenNames?: string, surname1?: string, surname2?: string, sex?: Sex },
  exclude: [] as string[]
})

function oppositeSex(sex: Sex): Sex {
  return sex === 'male' ? 'female' : sex === 'female' ? 'male' : 'unknown'
}

/** Spanish naming: children take the father's first surname and the mother's first surname. */
function childPrefill(family: FamilyView) {
  const p = person.value!
  const partners = [family.partner1, family.partner2].filter(x => !!x)
  const father = partners.find(x => x.sex === 'male') ?? (family.partner1?.sex !== 'female' ? family.partner1 : null)
  const mother = partners.find(x => x.sex === 'female') ?? (family.partner2?.sex !== 'male' ? family.partner2 : null)
  return {
    surname1: father?.surname1 ?? (p.sex !== 'female' ? p.surname1 : ''),
    surname2: mother?.surname1 ?? (p.sex === 'female' ? p.surname1 : '')
  }
}

function openRelative(mode: RelativeMode, options: Partial<Omit<typeof relative, 'open' | 'mode'>> = {}) {
  const p = person.value
  if (!p) return
  relative.mode = mode
  relative.familyId = options.familyId ?? null
  relative.familySlot = options.familySlot ?? null
  relative.childRelation = options.childRelation ?? 'biological'
  relative.exclude = options.exclude ?? []
  relative.prefill = options.prefill
    ?? (mode === 'father'
      ? { surname1: p.surname1 }
      : mode === 'mother'
        ? { surname1: p.surname2 }
        : mode === 'partner' || mode === 'setPartner'
          ? { sex: oppositeSex(p.sex) }
          : {})
  relative.open = true
}

function addParent(mode: 'father' | 'mother' | 'parent', relation: ChildRelation) {
  openRelative(mode, { childRelation: relation })
}

function addChild(family: FamilyView) {
  openRelative('child', {
    familyId: family.id,
    prefill: childPrefill(family),
    exclude: [family.partner1?.id, family.partner2?.id].filter((v): v is string => !!v)
  })
}

async function unlinkParents(family: ParentFamily) {
  const [first, second] = [family.partner1, family.partner2].filter(x => !!x).map(x => displayName(x))
  const parents = second ? t('people.detail.pair', { first, second }) : first ?? t('people.detail.theseParents')
  if (!await confirm({
    title: t('people.detail.unlinkTitle'),
    description: t('people.detail.unlinkDescription', { name: title.value, parents }),
    confirmLabel: t('people.detail.unlinkConfirm')
  })) return
  await mutate(() => api(`/api/families/${family.id}/children/${id.value}`, { method: 'DELETE' }), t('people.detail.unlinkFailed'))
}

async function removeChild(family: FamilyView, child: ChildLink) {
  if (!await confirm({
    title: t('people.detail.removeChildTitle', { name: displayName(child.person) }),
    description: t('people.detail.removeChildDescription'),
    confirmLabel: t('common.remove')
  })) return
  await mutate(() => api(`/api/families/${family.id}/children/${child.person.id}`, { method: 'DELETE' }), t('people.removeFailed'))
}

async function changeKind(family: FamilyView, kind: FamilyKind) {
  await mutate(() => api(`/api/families/${family.id}`, { method: 'PATCH', body: { kind } }))
}

async function removeFamily(family: FamilyView) {
  const partner = [family.partner1, family.partner2].find(x => x && x.id !== id.value)
  const ok = await confirm({
    title: t('people.detail.removeFamilyTitle'),
    description: partner
      ? t('people.detail.removeFamilyWithDescription', { name: displayName(partner) })
      : t('people.detail.removeFamilyDescription')
  })
  if (!ok) return
  await mutate(() => api(`/api/families/${family.id}`, { method: 'DELETE' }), t('common.deleteFailed'))
}

async function mutate(action: () => Promise<unknown>, errorTitle?: string) {
  try {
    await action()
    await changed()
  } catch (error) {
    notify.error(error, errorTitle)
  }
}

/* ---------------------------------- events -------------------------------- */

const eventModal = reactive({
  open: false,
  event: null as EventView | null,
  presetType: 'birth' as EventType,
  familyFirst: null as string | null,
  key: 0
})

const eventFamilies = computed(() => {
  const list = detail.value?.families ?? []
  const first = eventModal.familyFirst
  return first ? [...list].sort((a, b) => (a.id === first ? -1 : b.id === first ? 1 : 0)) : list
})

function newEvent(type: EventType, familyId: string | null = null) {
  eventModal.event = null
  eventModal.presetType = type
  eventModal.familyFirst = familyId
  eventModal.key++
  eventModal.open = true
}

function editEvent(event: EventView) {
  eventModal.event = event
  eventModal.presetType = event.type
  eventModal.familyFirst = null
  eventModal.key++
  eventModal.open = true
}

async function eventSaved() {
  eventModal.open = false
  await changed()
}

async function removeEvent(event: EventView) {
  if (!await confirm({ title: t('people.detail.removeEventTitle'), description: t('people.detail.removeEventDescription') })) return
  await mutate(() => api(`/api/events/${event.id}`, { method: 'DELETE' }), t('common.deleteFailed'))
}

const quickFacts: Array<{ type: EventType, label: string }> = (['birth', 'baptism', 'death', 'occupation'] as const)
  .map(type => ({ type, label: enumLabel('eventType', type) }))

const addFactItems = computed(() => [
  quickFacts.map(f => ({ label: f.label, icon: EVENT_TYPE_ICONS[f.type], onSelect: () => newEvent(f.type) })),
  [
    { label: t('people.detail.wedding'), icon: EVENT_TYPE_ICONS.marriage, disabled: !detail.value?.families.length, onSelect: () => newEvent('marriage') },
    { label: t('people.detail.otherFact'), icon: 'i-lucide-plus', onSelect: () => newEvent('residence') }
  ]
])

const occupations = computed(() => (detail.value?.events ?? []).filter(e =>
  e.type === 'occupation' && e.participants.some(p => p.personId === id.value && p.role === 'principal')
))

/* --------------------------- citations and media -------------------------- */

/**
 * Footnote numbering: citations of events in ledger order first, then those about the person or a
 * union. Each fact shows the numbers of its citations; the sources list uses the same numbers.
 */
const footnotes = computed(() => {
  const d = detail.value
  const empty = { ordered: [] as PersonDetail['citations'], byEvent: {} as Record<string, number[]>, byCitation: {} as Record<string, number> }
  if (!d) return empty
  const eventOrder = new Map(d.events.map((e, i) => [e.id, i]))
  const rank = (c: PersonDetail['citations'][number]) =>
    c.eventId && eventOrder.has(c.eventId) ? eventOrder.get(c.eventId)! : c.personId ? 100_000 : 200_000
  const ordered = [...d.citations].sort((a, b) => rank(a) - rank(b))
  ordered.forEach((c, i) => {
    empty.byCitation[c.id] = i + 1
    if (c.eventId) (empty.byEvent[c.eventId] ??= []).push(i + 1)
  })
  return { ...empty, ordered }
})

const citationsRef = ref<{ start: (eventId?: string) => void } | null>(null)
const namesRef = ref<{ start: (name: null) => void } | null>(null)
const galleryRef = ref<{ upload: () => void } | null>(null)

/* ------------------------ completing from the home page ----------------------- */

/** The person's own event of the first of `types` found: birth before baptism, as in summaries. */
function principalEvent(...types: EventType[]): EventView | undefined {
  const own = (detail.value?.events ?? []).filter(e => e.participants.some(p => p.personId === id.value && p.role === 'principal'))
  for (const type of types) {
    const found = own.find(e => e.type === type)
    if (found) return found
  }
  return undefined
}

/** Opens the form that fills one gap suggested on the home page. */
function complete(check: CompletenessCheck) {
  if (check === 'birth' || check === 'birthPlace') {
    const event = principalEvent('birth', 'baptism')
    return event ? editEvent(event) : newEvent('birth')
  }
  if (check === 'death' || check === 'deathPlace') {
    const event = principalEvent('death', 'burial')
    return event ? editEvent(event) : newEvent('death')
  }
  if (check === 'occupation') return newEvent('occupation')
  if (check === 'father' || check === 'mother') return addParent(check, 'biological')
  citationsRef.value?.start()
}

// /people/:id?complete=birth (from the home page) opens that form once the person is loaded.
watch([detail, () => route.query.complete], async ([loaded, check]) => {
  if (!loaded || typeof check !== 'string' || !(COMPLETENESS_CHECKS as readonly string[]).includes(check)) return
  await navigateTo({ query: { ...route.query, complete: undefined } }, { replace: true })
  await nextTick()
  complete(check as CompletenessCheck)
}, { immediate: true })
</script>

<template>
  <AppPage
    id="person"
    :title="title"
    back="/people"
  >
    <template #actions>
      <template v-if="person">
        <UButton
          icon="i-lucide-pencil"
          color="neutral"
          variant="outline"
          :label="t('common.edit')"
          class="hidden sm:inline-flex"
          @click="editing = true"
        />
        <UButton
          icon="i-lucide-pencil"
          color="neutral"
          variant="ghost"
          :aria-label="t('common.edit')"
          class="sm:hidden"
          @click="editing = true"
        />
        <UDropdownMenu
          :items="moreActions"
          :content="{ align: 'end' }"
        >
          <UButton
            icon="i-lucide-ellipsis-vertical"
            color="neutral"
            variant="ghost"
            :aria-label="t('common.moreActions')"
          />
        </UDropdownMenu>
      </template>
    </template>

    <div
      v-if="pending && !detail"
      class="mx-auto w-full max-w-6xl space-y-4"
    >
      <USkeleton class="h-32 w-full" />
      <div class="grid lg:grid-cols-[minmax(0,1fr)_22rem] gap-6">
        <USkeleton class="h-96" />
        <USkeleton class="h-96" />
      </div>
    </div>

    <UEmpty
      v-else-if="error || !detail || !person"
      icon="i-lucide-user-x"
      :title="error?.statusCode === 404 ? t('people.detail.notFoundTitle') : t('common.loadFailed')"
      :description="error?.statusCode === 404 ? t('people.detail.notFoundDescription') : loadError"
      :actions="[{ label: t('people.detail.backToList'), to: '/people', icon: 'i-lucide-arrow-left' }]"
    />

    <div
      v-else
      class="mx-auto w-full max-w-6xl space-y-8 pb-8"
    >
      <!-- Header -->
      <header class="flex flex-col sm:flex-row gap-6 sm:items-end border-b-[3px] border-double border-accented pb-6">
        <PersonAvatar
          v-if="person.photoMediaId"
          :person="person"
          size="3xl"
          class="shrink-0"
        />
        <div class="min-w-0 flex-1 space-y-2">
          <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span class="label-caps text-primary!">{{ t('common.person') }}</span>
            <span
              v-if="isHome"
              class="label-caps inline-flex items-center gap-1.5"
            >
              <img
                src="/seal.svg"
                alt=""
                class="size-5"
              >{{ t('people.detail.homePerson') }}
            </span>
          </div>
          <h1 class="text-4xl sm:text-5xl font-medium leading-[1.05] tracking-tight text-highlighted">
            {{ nameParts.main }}<em
              v-if="nameParts.last"
              class="font-normal"
            >{{ nameParts.last }}</em>
          </h1>
          <p class="font-mono text-[0.9375rem] text-highlighted">
            {{ lifeSpan(person) || t('people.detail.unknownDates') }}
          </p>
          <p class="text-muted">
            <span
              v-if="person.nickname"
              class="italic"
            >{{ t('people.detail.quotedNickname', { nickname: person.nickname }) }} · </span>
            <span>{{ enumLabel('sex', person.sex) }}</span>
            <template v-if="person.occupation">
              · {{ person.occupation }}
            </template>
            <template v-if="person.living">
              · <span class="text-secondary font-medium">{{ t('people.living') }}</span>
            </template>
          </p>
          <p
            v-if="birthLine || deathLine"
            class="text-sm text-toned"
          >
            <span v-if="birthLine">{{ birthLine.text }}</span>
            <span v-if="birthLine && deathLine"> &nbsp;—&nbsp; </span>
            <span v-if="deathLine">{{ deathLine.text }}</span>
          </p>
        </div>
      </header>

      <div class="grid lg:grid-cols-[minmax(0,1fr)_20rem] gap-x-12 gap-y-10 items-start">
        <!-- Main column -->
        <div class="space-y-10 min-w-0">
          <PersonSection
            :title="t('people.detail.events')"
            icon="i-lucide-calendar-days"
            :count="detail.events.length"
          >
            <template #actions>
              <UDropdownMenu
                :items="addFactItems"
                :content="{ align: 'end' }"
              >
                <UButton
                  size="sm"
                  color="primary"
                  variant="link"
                  icon="i-lucide-plus"
                  :label="t('common.add')"
                />
              </UDropdownMenu>
            </template>
            <EventTimeline
              v-if="detail.events.length"
              :events="detail.events"
              :person="person"
              :families="detail.families"
              :footnotes="footnotes.byEvent"
              @edit="editEvent"
              @remove="removeEvent"
              @cite="(e) => citationsRef?.start(e.id)"
            />
            <div
              v-else
              class="space-y-3"
            >
              <p class="text-sm text-dimmed">
                {{ t('people.detail.eventsEmpty') }}
              </p>
              <div class="flex flex-wrap gap-2">
                <UButton
                  v-for="f in quickFacts"
                  :key="f.type"
                  size="sm"
                  color="neutral"
                  variant="outline"
                  :icon="EVENT_TYPE_ICONS[f.type]"
                  :label="f.label"
                  @click="newEvent(f.type)"
                />
              </div>
            </div>
          </PersonSection>

          <PersonSection
            :title="t('people.detail.partnersAndChildren')"
            icon="i-lucide-heart"
            :count="detail.families.length"
          >
            <template #actions>
              <UButton
                size="sm"
                color="primary"
                variant="link"
                icon="i-lucide-plus"
                :label="t('families.addPartner')"
                @click="openRelative('partner')"
              />
            </template>
            <div
              v-if="detail.families.length"
              class="divide-y divide-default"
            >
              <FamilyCard
                v-for="family in detail.families"
                :key="family.id"
                :family="family"
                :person-id="id"
                :events="detail.events"
                @set-partner="(slot) => openRelative('setPartner', { familyId: family.id, familySlot: slot })"
                @add-child="addChild(family)"
                @remove-child="(child) => removeChild(family, child)"
                @change-kind="(kind) => changeKind(family, kind)"
                @add-marriage="newEvent('marriage', family.id)"
                @edit-event="editEvent"
                @remove="removeFamily(family)"
              />
            </div>
            <div
              v-else
              class="flex flex-wrap items-center gap-3"
            >
              <p class="text-sm text-dimmed">
                {{ t('people.detail.noPartners') }}
              </p>
              <UButton
                size="sm"
                color="neutral"
                variant="outline"
                icon="i-lucide-baby"
                :label="t('people.detail.addChildNoPartner')"
                @click="openRelative('child', { prefill: person.sex === 'female' ? { surname2: person.surname1 } : { surname1: person.surname1 } })"
              />
            </div>
          </PersonSection>

          <PersonSection
            :title="t('people.detail.sourcesAndCitations')"
            icon="i-lucide-book-marked"
            :count="detail.citations.length"
          >
            <template #actions>
              <UButton
                size="sm"
                color="primary"
                variant="link"
                icon="i-lucide-plus"
                :label="t('people.citations.add')"
                @click="citationsRef?.start()"
              />
            </template>
            <PersonCitations
              ref="citationsRef"
              :person-id="id"
              :citations="footnotes.ordered"
              :numbers="footnotes.byCitation"
              :events="detail.events"
              @changed="changed"
            />
          </PersonSection>

          <PersonSection
            :title="t('common.notes')"
            icon="i-lucide-notebook-pen"
          >
            <template #actions>
              <UButton
                size="sm"
                color="primary"
                variant="link"
                icon="i-lucide-pencil"
                :label="person.notes ? t('common.edit') : t('people.detail.write')"
                @click="editing = true"
              />
            </template>
            <p
              v-if="person.notes"
              class="text-sm text-default whitespace-pre-line leading-relaxed"
            >
              {{ person.notes }}
            </p>
            <p
              v-else
              class="text-sm text-dimmed"
            >
              {{ t('people.detail.notesEmpty') }}
            </p>
          </PersonSection>
        </div>

        <!-- Aside -->
        <aside class="space-y-10 min-w-0">
          <PersonSection
            :title="t('people.detail.parents')"
            icon="i-lucide-git-fork"
          >
            <FamilyParents
              :person-id="id"
              :families="detail.parentFamilies"
              @add-parent="addParent"
              @add-origin="openRelative('parent', { childRelation: 'adopted' })"
              @unlink="unlinkParents"
            />
          </PersonSection>

          <PersonSection
            :title="t('people.detail.occupations')"
            icon="i-lucide-hammer"
            :count="occupations.length"
          >
            <template #actions>
              <UButton
                size="sm"
                color="primary"
                variant="link"
                icon="i-lucide-plus"
                :aria-label="t('people.detail.addOccupation')"
                @click="newEvent('occupation')"
              />
            </template>
            <ul
              v-if="occupations.length"
              class="space-y-1.5"
            >
              <li
                v-for="o in occupations"
                :key="o.id"
              >
                <button
                  type="button"
                  class="text-left text-sm hover:text-primary"
                  @click="editEvent(o)"
                >
                  <span class="font-medium text-highlighted">{{ o.value || t('people.detail.occupationUnknown') }}</span>
                  <span
                    v-if="o.date || o.place"
                    class="block text-xs text-muted"
                  >{{ [formatFuzzyDate(o.date, 'long'), o.place?.name].filter(Boolean).join(' · ') }}</span>
                </button>
              </li>
            </ul>
            <p
              v-else
              class="text-sm text-dimmed"
            >
              {{ t('people.detail.occupationsEmpty') }}
            </p>
          </PersonSection>

          <PersonSection
            :title="t('people.detail.otherNames')"
            icon="i-lucide-signature"
            :count="detail.names.length"
          >
            <template #actions>
              <UButton
                size="sm"
                color="primary"
                variant="link"
                icon="i-lucide-plus"
                :aria-label="t('people.detail.addName')"
                @click="namesRef?.start(null)"
              />
            </template>
            <PersonNames
              ref="namesRef"
              :person-id="id"
              :names="detail.names"
              @changed="changed"
            />
          </PersonSection>

          <PersonSection
            :title="t('nav.media')"
            icon="i-lucide-images"
            :count="detail.media.length"
          >
            <template #actions>
              <UButton
                size="sm"
                color="primary"
                variant="link"
                icon="i-lucide-upload"
                :label="t('common.upload')"
                @click="galleryRef?.upload()"
              />
            </template>
            <PersonMediaGallery
              ref="galleryRef"
              :person-id="id"
              :media="detail.media"
              :photo-media-id="person.photoMediaId"
              @changed="changed"
            />
          </PersonSection>

          <PersonSection
            :title="t('nav.tasks')"
            icon="i-lucide-list-checks"
            :count="detail.tasks.filter(task => task.status !== 'done' && task.status !== 'cancelled').length"
          >
            <PersonTasks
              :person-id="id"
              :tasks="detail.tasks"
              @changed="refresh"
            />
          </PersonSection>
        </aside>
      </div>
    </div>

    <!-- Modals -->
    <UModal
      v-model:open="editing"
      :title="t('people.detail.editTitle', { name: title })"
    >
      <template #body>
        <PersonForm
          v-if="person"
          :person="person"
          :media="detail?.media ?? []"
          @saved="saved"
          @cancel="editing = false"
        />
      </template>
    </UModal>

    <FamilyRelativeModal
      v-if="person"
      v-model:open="relative.open"
      :person="person"
      :mode="relative.mode"
      :family-id="relative.familyId"
      :family-slot="relative.familySlot"
      :child-relation="relative.childRelation"
      :prefill="relative.prefill"
      :exclude="relative.exclude"
      @done="changed"
    />

    <UModal
      v-model:open="eventModal.open"
      :title="eventModal.event ? t('people.detail.editEvent') : t('people.detail.newEvent')"
      :ui="{ content: 'sm:max-w-2xl' }"
    >
      <template #body>
        <EventForm
          :key="eventModal.key"
          :event="eventModal.event"
          :person-id="id"
          :families="eventFamilies"
          :preset-type="eventModal.presetType"
          @saved="eventSaved"
          @cancel="eventModal.open = false"
        />
      </template>
    </UModal>
  </AppPage>
</template>
