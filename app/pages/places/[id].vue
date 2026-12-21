<script setup lang="ts">
import { EVENT_TYPE_ICONS } from '#shared/constants/domain'
import type { EventView, Place } from '#shared/types/api'
import { formatFuzzyDate } from '#shared/utils/dates'
import { enumLabel } from '#shared/utils/labels'
import { displayName } from '#shared/utils/names'

const route = useRoute()
const id = computed(() => String(route.params.id))
const api = useApi()
const { t } = useI18n()
const notify = useNotify()
const toErrorText = useErrorMessage()
const confirm = useConfirm()

const { data: place, error, refresh: refreshPlace } = useApiData<Place | null>(
  () => `place-${id.value}`,
  () => `/api/places/${id.value}`,
  () => null
)
const { data: events, pending: eventsPending } = useApiData<EventView[]>(
  () => `events-place-${id.value}`,
  () => `/api/events?placeId=${id.value}`,
  () => []
)
const errorText = computed(() => (error.value ? toErrorText(error.value) : ''))
const editing = ref(false)
const { byId } = usePersons()
const { defaultCountry } = useAppSettings()

const hasCoordinates = computed(() => place.value?.latitude != null && place.value?.longitude != null)
const osmUrl = computed(() => place.value && hasCoordinates.value
  ? `https://www.openstreetmap.org/?mlat=${place.value.latitude}&mlon=${place.value.longitude}#map=15/${place.value.latitude}/${place.value.longitude}`
  : null)

/** Events grouped by century, oldest first (the API already sorts by date). */
const groups = computed(() => {
  const map = new Map<string, EventView[]>()
  for (const event of events.value) {
    const year = event.date?.start.year
    const century = year ? Math.floor((year - 1) / 100) + 1 : null
    const key = century ? t('places.detail.century', { roman: toRoman(century), ordinal: ordinal(century) }) : t('places.detail.undated')
    map.set(key, [...(map.get(key) ?? []), event])
  }
  return [...map.entries()]
})

/** 19 → "19th", for the English century headings. */
function ordinal(n: number): string {
  const tens = n % 100
  const suffix = tens >= 11 && tens <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'
  return `${n}${suffix}`
}

function toRoman(n: number): string {
  const table: Array<[number, string]> = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
  let out = ''
  for (const [value, symbol] of table) {
    while (n >= value) {
      out += symbol
      n -= value
    }
  }
  return out
}

/** Who the event is about: its principals, or the couple for marriages and other family events. */
function principals(event: EventView): Array<{ id: string, personId: string, name: string }> {
  const list = event.participants.filter(p => p.role === 'principal')
  if (list.length || !event.familyPartnerIds.length) return list
  return event.familyPartnerIds.map(personId => ({ id: personId, personId, name: displayName(byId.value.get(personId)) }))
}

function others(event: EventView) {
  return event.participants.filter(p => p.role !== 'principal')
}

async function remove() {
  if (!place.value) return
  const ok = await confirm({
    title: t('places.confirmDelete', { name: place.value.name }),
    description: events.value.length
      ? t('places.deleteKeepsEvents', events.value.length)
      : t('common.cannotUndo')
  })
  if (!ok) return
  try {
    await api<{ ok: boolean }>(`/api/places/${id.value}`, { method: 'DELETE' })
    await Promise.all([refreshNuxtData('places'), invalidateTree()])
    notify.success(t('places.deleted'))
    await navigateTo('/places')
  } catch (e) {
    notify.error(e, t('common.deleteFailed'))
  }
}

async function onSaved() {
  editing.value = false
  await Promise.all([refreshPlace(), invalidateTree()])
  notify.success(t('places.saved'))
}
</script>

<template>
  <AppPage
    id="place"
    :title="place?.name ?? t('common.place')"
    back="/places"
  >
    <template #actions>
      <template v-if="place">
        <UButton
          icon="i-lucide-pencil"
          :label="t('common.edit')"
          color="neutral"
          variant="outline"
          class="hidden sm:inline-flex"
          @click="editing = true"
        />
        <UDropdownMenu
          :items="[[
            { label: t('common.edit'), icon: 'i-lucide-pencil', onSelect: () => (editing = true) },
            { label: t('places.detail.deletePlace'), icon: 'i-lucide-trash-2', color: 'error', onSelect: remove }
          ]]"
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

    <UEmpty
      v-if="error"
      icon="i-lucide-map-pin-off"
      :title="t('places.detail.notFound')"
      :description="errorText"
    >
      <template #actions>
        <UButton
          to="/places"
          :label="t('places.detail.backToPlaces')"
          icon="i-lucide-arrow-left"
        />
      </template>
    </UEmpty>

    <div
      v-else-if="!place"
      class="space-y-3"
    >
      <USkeleton class="h-8 w-1/2" />
      <USkeleton class="h-20 w-full" />
    </div>

    <div
      v-else
      class="space-y-8 max-w-4xl"
    >
      <section class="space-y-3">
        <h1 class="text-2xl sm:text-3xl font-semibold text-highlighted">
          {{ place.name }}
        </h1>
        <dl class="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
          <div v-if="place.parish">
            <dt class="text-muted">
              {{ t('places.parish') }}
            </dt>
            <dd>{{ place.parish }}</dd>
          </div>
          <div v-if="place.municipality">
            <dt class="text-muted">
              {{ t('places.municipality') }}
            </dt>
            <dd>{{ place.municipality }}</dd>
          </div>
          <div v-if="place.province">
            <dt class="text-muted">
              {{ t('places.province') }}
            </dt>
            <dd>{{ place.province }}</dd>
          </div>
          <div>
            <dt class="text-muted">
              {{ t('places.country') }}
            </dt>
            <dd>{{ place.country || defaultCountry || '—' }}</dd>
          </div>
          <div>
            <dt class="text-muted">
              {{ t('places.coordinates') }}
            </dt>
            <dd
              v-if="hasCoordinates"
              class="tabular-nums"
            >
              {{ place.latitude?.toFixed(5) }}, {{ place.longitude?.toFixed(5) }}
              <a
                v-if="osmUrl"
                :href="osmUrl"
                target="_blank"
                rel="noopener"
                class="ml-1 text-primary hover:underline"
              >OpenStreetMap</a>
            </dd>
            <dd
              v-else
              class="text-dimmed"
            >
              <i18n-t
                keypath="places.detail.noCoordinates"
                tag="span"
              >
                <template #find>
                  <button
                    type="button"
                    class="text-primary hover:underline"
                    @click="editing = true"
                  >
                    {{ t('places.detail.findThem') }}
                  </button>
                </template>
              </i18n-t>
            </dd>
          </div>
        </dl>
        <p
          v-if="place.notes"
          class="text-sm text-toned whitespace-pre-line"
        >
          {{ place.notes }}
        </p>
        <UButton
          v-if="hasCoordinates"
          :to="`/timeline?place=${place.id}`"
          icon="i-lucide-map"
          :label="t('common.viewOnMap')"
          color="neutral"
          variant="outline"
          size="sm"
        />
      </section>

      <section class="space-y-4">
        <h2 class="text-xl font-semibold text-highlighted">
          {{ t('places.detail.eventsHere') }}
          <span class="text-base font-normal text-muted tabular-nums">({{ events.length }})</span>
        </h2>
        <div
          v-if="eventsPending && !events.length"
          class="space-y-2"
        >
          <USkeleton
            v-for="i in 3"
            :key="i"
            class="h-12 w-full"
          />
        </div>
        <p
          v-else-if="!events.length"
          class="text-sm text-dimmed italic"
        >
          {{ t('places.detail.noEvents') }}
        </p>
        <template v-else>
          <div
            v-for="[label, list] in groups"
            :key="label"
            class="space-y-2"
          >
            <h3 class="text-sm font-semibold uppercase tracking-wide text-muted font-sans">
              {{ label }}
            </h3>
            <ul class="divide-y divide-default rounded-lg border border-default bg-elevated/40">
              <li
                v-for="event in list"
                :key="event.id"
                class="flex items-start gap-3 px-4 py-3"
              >
                <UIcon
                  :name="EVENT_TYPE_ICONS[event.type]"
                  class="size-5 mt-0.5 text-primary shrink-0"
                />
                <div class="min-w-0 flex-1 text-sm">
                  <p class="text-highlighted">
                    <span class="font-medium">{{ enumLabel('eventType', event.type) }}</span><template v-if="event.value">
                      · {{ event.value }}
                    </template>
                    <template v-if="principals(event).length">
                      {{ t('places.detail.of') }}
                      <template
                        v-for="(p, i) in principals(event)"
                        :key="p.id"
                      >
                        <span v-if="i > 0"> {{ t('places.detail.and') }} </span>
                        <NuxtLink
                          :to="`/people/${p.personId}`"
                          class="hover:text-primary underline decoration-default underline-offset-2"
                        >{{ p.name }}</NuxtLink>
                      </template>
                    </template>
                  </p>
                  <p
                    v-if="others(event).length"
                    class="text-xs text-muted mt-0.5"
                  >
                    <template
                      v-for="(p, i) in others(event)"
                      :key="p.id"
                    >
                      <span v-if="i > 0">, </span>
                      {{ enumLabel('participantRole', p.role) }}:
                      <NuxtLink
                        :to="`/people/${p.personId}`"
                        class="hover:text-primary"
                      >{{ p.name }}</NuxtLink>
                    </template>
                  </p>
                  <p
                    v-if="event.description"
                    class="text-xs text-muted mt-0.5"
                  >
                    {{ event.description }}
                  </p>
                </div>
                <span class="text-xs text-muted tabular-nums shrink-0 mt-0.5">{{ formatFuzzyDate(event.date) || t('places.detail.undated') }}</span>
              </li>
            </ul>
          </div>
        </template>
      </section>
    </div>

    <UModal
      v-model:open="editing"
      :title="t('places.editPlace')"
    >
      <template #body>
        <PlaceForm
          :place="place"
          @saved="onSaved"
          @cancel="editing = false"
        />
      </template>
    </UModal>
  </AppPage>
</template>
