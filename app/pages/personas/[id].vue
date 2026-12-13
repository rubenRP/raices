<script setup lang="ts">
import { COMPLETENESS_CHECKS, EVENT_TYPE_ICONS, SEX_LABELS, type ChildRelation, type CompletenessCheck, type EventType, type FamilyKind, type Sex } from '#shared/constants/domain'
import type { ChildLink, EventView, FamilyView, Person, PersonDetail } from '#shared/types/api'
import { formatFuzzyDate } from '#shared/utils/dates'
import { lifeSpan, vitalLine } from '#shared/utils/format'
import { displayName } from '#shared/utils/names'

type RelativeMode = 'father' | 'mother' | 'parent' | 'partner' | 'child' | 'setPartner'
type ParentFamily = PersonDetail['parentFamilies'][number]

const route = useRoute()
const api = useApi()
const notify = useNotify()
const confirm = useConfirm()
const { settings, setHomePerson } = useAppSettings()

const id = computed(() => String(route.params.id))
const { data: detail, pending, error, refresh } = useApiData<PersonDetail | null>(
  () => `person-${id.value}`,
  () => `/api/persons/${id.value}`,
  () => null
)

const person = computed(() => detail.value?.person ?? null)
const loadError = computed(() => (error.value ? errorMessage(error.value) : ''))
const isHome = computed(() => settings.value.homePersonId === id.value)
const title = computed(() => (person.value ? displayName(person.value) : 'Persona'))
/** The heading sets the second surname in italics, as in the register mock-up. */
const nameParts = computed(() => {
  const p = person.value
  if (!p) return { main: '', last: '' }
  const main = [p.givenNames, p.surname1].map(s => s.trim()).filter(Boolean).join(' ')
  const last = p.surname2?.trim() ?? ''
  return main ? { main, last } : { main: title.value, last: '' }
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

function sexWord(sex: Sex, male: string, female: string, neutral: string) {
  return sex === 'male' ? male : sex === 'female' ? female : neutral
}

const birthLine = computed(() => {
  const p = person.value
  if (!p?.birth) return null
  const verb = p.birth.type === 'baptism' ? sexWord(p.sex, 'Bautizado', 'Bautizada', 'Bautizado/a') : sexWord(p.sex, 'Nacido', 'Nacida', 'Nació')
  return { icon: EVENT_TYPE_ICONS[p.birth.type], text: `${verb} ${vitalLine(p.birth)}`.trim() }
})
const deathLine = computed(() => {
  const p = person.value
  if (!p?.death) return null
  const verb = p.death.type === 'burial' ? sexWord(p.sex, 'Enterrado', 'Enterrada', 'Enterrado/a') : sexWord(p.sex, 'Fallecido', 'Fallecida', 'Murió')
  return { icon: EVENT_TYPE_ICONS[p.death.type], text: `${verb} ${vitalLine(p.death)}`.trim() }
})

async function toggleHome() {
  try {
    await setHomePerson(isHome.value ? null : id.value)
    notify.success(isHome.value ? `${title.value} es ahora la persona raíz` : 'Ya no hay persona raíz')
  } catch (error) {
    notify.error(error)
  }
}

async function removePerson() {
  const ok = await confirm({
    title: `¿Eliminar a ${title.value}?`,
    description: 'Se borran también sus hechos y citas propias. Sus familiares siguen en el árbol, pero sin este vínculo.'
  })
  if (!ok) return
  try {
    await api(`/api/persons/${id.value}`, { method: 'DELETE' })
    if (isHome.value) await setHomePerson(null)
    await invalidateTree()
    notify.success('Persona eliminada')
    await navigateTo('/personas')
  } catch (error) {
    notify.error(error, 'No se ha podido eliminar')
  }
}

const moreActions = computed(() => [[
  { label: 'Ver en el árbol', icon: 'i-lucide-network', to: `/arbol?persona=${id.value}` },
  { label: 'Ver en el abanico', icon: 'i-lucide-chart-pie', to: `/arbol/abanico?persona=${id.value}` },
  { label: isHome.value ? 'Dejar de ser persona raíz' : 'Definir como persona raíz', icon: 'i-lucide-house', onSelect: toggleHome }
], [
  { label: 'Eliminar persona', icon: 'i-lucide-trash-2', color: 'error' as const, onSelect: removePerson }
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
  const names = [family.partner1, family.partner2].filter(x => !!x).map(x => displayName(x)).join(' y ') || 'estos padres'
  if (!await confirm({ title: '¿Quitar el vínculo?', description: `${title.value} dejará de figurar como hijo/a de ${names}. Nadie se borra del árbol.`, confirmLabel: 'Quitar vínculo' })) return
  await mutate(() => api(`/api/families/${family.id}/children/${id.value}`, { method: 'DELETE' }), 'No se ha podido quitar el vínculo')
}

async function removeChild(family: FamilyView, child: ChildLink) {
  if (!await confirm({ title: `¿Quitar a ${displayName(child.person)} de los hijos?`, description: 'La persona sigue en el árbol.', confirmLabel: 'Quitar' })) return
  await mutate(() => api(`/api/families/${family.id}/children/${child.person.id}`, { method: 'DELETE' }), 'No se ha podido quitar')
}

async function changeKind(family: FamilyView, kind: FamilyKind) {
  await mutate(() => api(`/api/families/${family.id}`, { method: 'PATCH', body: { kind } }))
}

async function removeFamily(family: FamilyView) {
  const partner = [family.partner1, family.partner2].find(x => x && x.id !== id.value)
  const ok = await confirm({
    title: '¿Eliminar esta unión?',
    description: `Se borra la unión${partner ? ` con ${displayName(partner)}` : ''} y su boda, si la hay. Las personas, hijos incluidos, siguen en el árbol.`
  })
  if (!ok) return
  await mutate(() => api(`/api/families/${family.id}`, { method: 'DELETE' }), 'No se ha podido eliminar')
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
  if (!await confirm({ title: '¿Eliminar este hecho?', description: 'También se borran sus citas.' })) return
  await mutate(() => api(`/api/events/${event.id}`, { method: 'DELETE' }), 'No se ha podido eliminar')
}

const quickFacts: Array<{ type: EventType, label: string }> = [
  { type: 'birth', label: 'Nacimiento' },
  { type: 'baptism', label: 'Bautismo' },
  { type: 'death', label: 'Defunción' },
  { type: 'occupation', label: 'Profesión' }
]

const addFactItems = computed(() => [
  quickFacts.map(f => ({ label: f.label, icon: EVENT_TYPE_ICONS[f.type], onSelect: () => newEvent(f.type) })),
  [
    { label: 'Boda', icon: EVENT_TYPE_ICONS.marriage, disabled: !detail.value?.families.length, onSelect: () => newEvent('marriage') },
    { label: 'Otro hecho…', icon: 'i-lucide-plus', onSelect: () => newEvent('residence') }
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

// /personas/:id?completar=birth (from the home page) opens that form once the person is loaded.
watch([detail, () => route.query.completar], async ([loaded, check]) => {
  if (!loaded || typeof check !== 'string' || !(COMPLETENESS_CHECKS as readonly string[]).includes(check)) return
  await navigateTo({ query: { ...route.query, completar: undefined } }, { replace: true })
  await nextTick()
  complete(check as CompletenessCheck)
}, { immediate: true })
</script>

<template>
  <AppPage
    id="person"
    :title="title"
    back="/personas"
  >
    <template #actions>
      <template v-if="person">
        <UButton
          icon="i-lucide-pencil"
          color="neutral"
          variant="outline"
          label="Editar"
          class="hidden sm:inline-flex"
          @click="editing = true"
        />
        <UButton
          icon="i-lucide-pencil"
          color="neutral"
          variant="ghost"
          aria-label="Editar"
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
            aria-label="Más acciones"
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
      :title="error?.statusCode === 404 ? 'Esta persona no existe' : 'No se ha podido cargar'"
      :description="error?.statusCode === 404 ? 'Puede que se haya eliminado.' : loadError"
      :actions="[{ label: 'Volver a personas', to: '/personas', icon: 'i-lucide-arrow-left' }]"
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
            <span class="label-caps text-primary!">Persona</span>
            <span
              v-if="isHome"
              class="label-caps inline-flex items-center gap-1.5"
            >
              <span class="size-1.5 rotate-45 bg-primary" />Persona raíz
            </span>
          </div>
          <h1 class="text-4xl sm:text-5xl font-medium leading-[1.05] tracking-tight text-highlighted">
            {{ nameParts.main }}<em
              v-if="nameParts.last"
              class="font-normal"
            >{{ ` ${nameParts.last}` }}</em>
          </h1>
          <p class="font-mono text-[0.9375rem] text-highlighted">
            {{ lifeSpan(person) || 'Fechas desconocidas' }}
          </p>
          <p class="text-muted">
            <span
              v-if="person.nickname"
              class="italic"
            >«{{ person.nickname }}» · </span>
            <span>{{ SEX_LABELS[person.sex] }}</span>
            <template v-if="person.occupation">
              · {{ person.occupation }}
            </template>
            <template v-if="person.living">
              · <span class="text-secondary font-medium">Vive</span>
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
            title="Hechos"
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
                  label="Añadir"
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
                Anota lo que dicen los documentos: nacimiento o bautismo, boda, profesión, defunción…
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
            title="Parejas e hijos"
            icon="i-lucide-heart"
            :count="detail.families.length"
          >
            <template #actions>
              <UButton
                size="sm"
                color="primary"
                variant="link"
                icon="i-lucide-plus"
                label="Añadir pareja"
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
                Sin parejas registradas.
              </p>
              <UButton
                size="sm"
                color="neutral"
                variant="outline"
                icon="i-lucide-baby"
                label="Añadir hijo/a sin pareja conocida"
                @click="openRelative('child', { prefill: person.sex === 'female' ? { surname2: person.surname1 } : { surname1: person.surname1 } })"
              />
            </div>
          </PersonSection>

          <PersonSection
            title="Fuentes y citas"
            icon="i-lucide-book-marked"
            :count="detail.citations.length"
          >
            <template #actions>
              <UButton
                size="sm"
                color="primary"
                variant="link"
                icon="i-lucide-plus"
                label="Añadir fuente"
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
            title="Notas"
            icon="i-lucide-notebook-pen"
          >
            <template #actions>
              <UButton
                size="sm"
                color="primary"
                variant="link"
                icon="i-lucide-pencil"
                :label="person.notes ? 'Editar' : 'Escribir'"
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
              Recuerdos de la familia, dudas, hipótesis por confirmar…
            </p>
          </PersonSection>
        </div>

        <!-- Aside -->
        <aside class="space-y-10 min-w-0">
          <PersonSection
            title="Padres"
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
            title="Profesiones"
            icon="i-lucide-hammer"
            :count="occupations.length"
          >
            <template #actions>
              <UButton
                size="sm"
                color="primary"
                variant="link"
                icon="i-lucide-plus"
                aria-label="Añadir profesión"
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
                  <span class="font-medium text-highlighted">{{ o.value || 'Profesión sin indicar' }}</span>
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
              Labrador, jornalero, minero… Suele aparecer en partidas y padrones.
            </p>
          </PersonSection>

          <PersonSection
            title="Otros nombres"
            icon="i-lucide-signature"
            :count="detail.names.length"
          >
            <template #actions>
              <UButton
                size="sm"
                color="primary"
                variant="link"
                icon="i-lucide-plus"
                aria-label="Añadir nombre"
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
            title="Documentos y fotos"
            icon="i-lucide-images"
            :count="detail.media.length"
          >
            <template #actions>
              <UButton
                size="sm"
                color="primary"
                variant="link"
                icon="i-lucide-upload"
                label="Subir"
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
            title="Tareas"
            icon="i-lucide-list-checks"
            :count="detail.tasks.filter(t => t.status !== 'done' && t.status !== 'cancelled').length"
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
      :title="`Editar a ${title}`"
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
      :title="eventModal.event ? 'Editar hecho' : 'Nuevo hecho'"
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
