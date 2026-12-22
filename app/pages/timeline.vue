<script setup lang="ts">
import { EVENT_TYPES, EVENT_TYPE_ICONS, type EventType } from '#shared/constants/domain'
import type { EventView } from '#shared/types/api'
import { enumItems, enumLabel } from '#shared/utils/labels'
import { displayName } from '#shared/utils/names'
import { buildIndex } from '#shared/utils/tree/graph'
import {
  TIMELINE_SCOPES,
  filterEvents,
  groupByCentury,
  placeMarkers,
  scopePeople,
  yearBins,
  type TimelineScope
} from '#shared/utils/tree/timeline'
import { resolveFocus } from '#shared/utils/tree/view'

const route = useRoute()
const { t } = useI18n()
const { graph, pending: graphPending } = useGraph()
const { settings } = useAppSettings()
const { data: events, pending: eventsPending } = useApiData<EventView[]>('events-all', '/api/events', () => [])

const index = computed(() => buildIndex(graph.value))
const personId = computed(() => resolveFocus(index.value, route.query.person, settings.value.homePersonId))

const scope = computed<TimelineScope>({
  get: () => (TIMELINE_SCOPES as readonly string[]).includes(String(route.query.scope)) ? route.query.scope as TimelineScope : 'ancestors',
  set: value => void navigateTo({ query: { ...route.query, scope: value } }, { replace: true })
})
const pickerValue = computed({
  get: () => personId.value,
  set: (value: string | null | undefined) => value && navigateTo({ query: { ...route.query, person: value } }, { replace: true })
})
const types = ref<EventType[]>([])
const selectedPlaceId = ref<string | null>(typeof route.query.place === 'string' ? route.query.place : null)
watch(() => route.query.place, (value) => {
  selectedPlaceId.value = typeof value === 'string' ? value : null
})

const SCOPE_ITEMS = enumItems('timelineScope', TIMELINE_SCOPES)
const TYPE_ITEMS = enumItems('eventType', EVENT_TYPES).map(item => ({ ...item, icon: EVENT_TYPE_ICONS[item.value] }))

const people = computed(() => scopePeople(index.value, personId.value, scope.value))
const filtered = computed(() => filterEvents(events.value, people.value, {
  types: types.value,
  anyRoleFor: scope.value === 'person' ? personId.value : null
}))
const groups = computed(() => groupByCentury(filtered.value))
const map = computed(() => placeMarkers(filtered.value))
const bins = computed(() => yearBins(map.value.markers.map(m => m.earliestYear).filter((y): y is number => y !== null), 4))

function eventTitle(event: EventView): string {
  const label = enumLabel('eventType', event.type)
  return event.value ? `${label}: ${event.value}` : label
}

/** People the event is about: protagonists, or the couple for marriages. */
function protagonists(event: EventView): Array<{ id: string, name: string }> {
  const principals = event.participants.filter(p => p.role === 'principal').map(p => ({ id: p.personId, name: p.name }))
  const partners = event.familyPartnerIds
    .filter(id => !principals.some(p => p.id === id))
    .map(id => ({ id, name: displayName(index.value.persons.get(id)) }))
  return [...partners, ...principals]
}

function selectedRole(event: EventView): string | null {
  if (scope.value !== 'person' || !personId.value) return null
  const own = event.participants.find(p => p.personId === personId.value)
  if (!own || own.role === 'principal' || event.familyPartnerIds.includes(personId.value)) return null
  return enumLabel('participantRole', own.role)
}

function selectPlace(placeId: string) {
  selectedPlaceId.value = placeId
  void nextTick(() => {
    document.querySelector(`[data-place="${placeId}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  })
}

const colorMode = useColorMode()
const legendSwatches = computed(() => {
  const dark = colorMode.value === 'dark'
  const ramp = dark ? ['#9B2C1F', '#B8412F', '#CF6655', '#EDBDB3'] : ['#CF6655', '#B8412F', '#9B2C1F', '#521A14']
  // Oldest first, matching the bins.
  return bins.value.map((year, i) => ({ year, color: ramp[ramp.length - 1 - i]! }))
})

const loading = computed(() => (graphPending.value || eventsPending.value) && !events.value.length)
</script>

<template>
  <AppPage
    id="timeline"
    :title="t('nav.timeline')"
  >
    <template #toolbar>
      <UDashboardToolbar>
        <template #left>
          <div class="w-60 shrink-0">
            <PersonPicker
              v-model="pickerValue"
              :placeholder="t('timeline.pickerPlaceholder')"
            />
          </div>
          <USelect
            v-model="scope"
            :items="SCOPE_ITEMS"
            class="w-48 shrink-0"
            :aria-label="t('timeline.scopeLabel')"
          />
        </template>
        <template #right>
          <USelectMenu
            v-model="types"
            :items="TYPE_ITEMS"
            value-key="value"
            multiple
            :placeholder="t('timeline.allEvents')"
            icon="i-lucide-filter"
            class="w-56 shrink-0"
            :aria-label="t('timeline.filterByType')"
          />
        </template>
      </UDashboardToolbar>
    </template>

    <div
      v-if="loading"
      class="grid place-items-center py-24"
    >
      <UIcon
        name="i-lucide-loader-circle"
        class="size-8 animate-spin text-primary"
      />
    </div>
    <TreeEmpty v-else-if="!graph.persons.length" />
    <div
      v-else
      class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]"
    >
      <div class="order-first lg:order-last lg:sticky lg:top-0 lg:self-start space-y-2">
        <div class="h-[45vh] lg:h-[calc(100dvh-11rem)] min-h-72">
          <ClientOnly>
            <TimelineEventsMap
              :markers="map.markers"
              :bins="bins"
              :selected-id="selectedPlaceId"
              @select="selectPlace"
            />
          </ClientOnly>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted">
          <div
            v-if="legendSwatches.length > 1"
            class="flex items-center gap-2"
          >
            <span>{{ t('timeline.firstEvent') }}</span>
            <span
              v-for="s in legendSwatches"
              :key="s.year"
              class="inline-flex items-center gap-1"
            >
              <span
                class="size-3 rounded-full ring-1 ring-default"
                :style="{ background: s.color }"
              />{{ s.year }}
            </span>
            <span>{{ t('timeline.sizeLegend') }}</span>
          </div>
          <p v-if="map.unmapped || map.placeless">
            <template v-if="map.unmapped">
              {{ t('timeline.unmapped', map.unmapped) }} —
              <NuxtLink
                to="/places"
                class="text-primary hover:underline"
              >{{ t('timeline.addCoordinates') }}</NuxtLink><template v-if="map.placeless">
                ·
              </template>
            </template>
            <template v-if="map.placeless">
              {{ t('timeline.placeless', { n: map.placeless }) }}
            </template>
          </p>
        </div>
      </div>

      <div class="min-w-0">
        <AppEmpty
          v-if="!events.length"
          :title="t('timeline.emptyTitle')"
          :description="t('timeline.emptyNone')"
        />
        <UEmpty
          v-else-if="!filtered.length"
          icon="i-lucide-calendar-x"
          :title="t('timeline.emptyTitle')"
          :description="t('timeline.emptyFiltered')"
        />
        <ol
          v-else
          class="space-y-8"
        >
          <li
            v-for="group in groups"
            :key="group.label"
          >
            <h2 class="sticky top-0 z-10 -mx-1 px-1 py-1 bg-default/95 backdrop-blur font-display text-lg font-semibold text-highlighted">
              {{ group.label }}
            </h2>
            <ol class="mt-2 border-s border-default ms-2 space-y-4">
              <li
                v-for="yearGroup in group.years"
                :key="yearGroup.year"
                class="ps-5 relative"
              >
                <span
                  class="absolute -start-[5px] top-1.5 size-2.5 rounded-full bg-primary ring-4 ring-default"
                  aria-hidden="true"
                />
                <p class="text-sm font-semibold tabular-nums text-toned">
                  {{ yearGroup.year }}
                </p>
                <ul class="mt-1 space-y-2">
                  <TimelineEventItem
                    v-for="event in yearGroup.events"
                    :key="event.id"
                    :event="event"
                    :title="eventTitle(event)"
                    :people="protagonists(event)"
                    :role="selectedRole(event)"
                    :selected="!!event.place && event.place.id === selectedPlaceId"
                    @place="selectPlace"
                  />
                </ul>
              </li>
              <li
                v-if="group.undated.length"
                class="ps-5 relative"
              >
                <span
                  class="absolute -start-[5px] top-1.5 size-2.5 rounded-full bg-accented ring-4 ring-default"
                  aria-hidden="true"
                />
                <ul class="space-y-2">
                  <TimelineEventItem
                    v-for="event in group.undated"
                    :key="event.id"
                    :event="event"
                    :title="eventTitle(event)"
                    :people="protagonists(event)"
                    :role="selectedRole(event)"
                    :selected="!!event.place && event.place.id === selectedPlaceId"
                    @place="selectPlace"
                  />
                </ul>
              </li>
            </ol>
          </li>
        </ol>
        <p
          v-if="filtered.length"
          class="mt-6 text-xs text-dimmed"
        >
          {{ t('timeline.summary', { events: t('timeline.eventsCount', filtered.length), places: t('timeline.mapPlacesCount', map.markers.length) }) }}
        </p>
      </div>
    </div>
  </AppPage>
</template>
