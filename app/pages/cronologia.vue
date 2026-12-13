<script setup lang="ts">
import { EVENT_TYPES, EVENT_TYPE_ICONS, EVENT_TYPE_LABELS, PARTICIPANT_ROLE_LABELS, type EventType } from '#shared/constants/domain'
import type { EventView } from '#shared/types/api'
import { displayName } from '#shared/utils/names'
import { buildIndex } from '#shared/utils/tree/graph'
import {
  TIMELINE_SCOPES,
  TIMELINE_SCOPE_LABELS,
  filterEvents,
  groupByCentury,
  placeMarkers,
  scopePeople,
  yearBins,
  type TimelineScope
} from '#shared/utils/tree/timeline'
import { resolveFocus } from '#shared/utils/tree/view'

const route = useRoute()
const { graph, pending: graphPending } = useGraph()
const { settings } = useAppSettings()
const { data: events, pending: eventsPending } = useApiData<EventView[]>('events-all', '/api/events', () => [])

const index = computed(() => buildIndex(graph.value))
const personId = computed(() => resolveFocus(index.value, route.query.persona, settings.value.homePersonId))

const scope = computed<TimelineScope>({
  get: () => (TIMELINE_SCOPES as readonly string[]).includes(String(route.query.alcance)) ? route.query.alcance as TimelineScope : 'ancestors',
  set: value => void navigateTo({ query: { ...route.query, alcance: value } }, { replace: true })
})
const pickerValue = computed({
  get: () => personId.value,
  set: (value: string | null | undefined) => value && navigateTo({ query: { ...route.query, persona: value } }, { replace: true })
})
const types = ref<EventType[]>([])
const selectedPlaceId = ref<string | null>(typeof route.query.lugar === 'string' ? route.query.lugar : null)
watch(() => route.query.lugar, (value) => {
  selectedPlaceId.value = typeof value === 'string' ? value : null
})

const SCOPE_ITEMS = TIMELINE_SCOPES.map(value => ({ value, label: TIMELINE_SCOPE_LABELS[value] }))
const TYPE_ITEMS = EVENT_TYPES.map(value => ({ value, label: EVENT_TYPE_LABELS[value], icon: EVENT_TYPE_ICONS[value] }))

const people = computed(() => scopePeople(index.value, personId.value, scope.value))
const filtered = computed(() => filterEvents(events.value, people.value, {
  types: types.value,
  anyRoleFor: scope.value === 'person' ? personId.value : null
}))
const groups = computed(() => groupByCentury(filtered.value))
const map = computed(() => placeMarkers(filtered.value))
const bins = computed(() => yearBins(map.value.markers.map(m => m.earliestYear).filter((y): y is number => y !== null), 4))

function eventTitle(event: EventView): string {
  const label = EVENT_TYPE_LABELS[event.type]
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
  return PARTICIPANT_ROLE_LABELS[own.role]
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
  const ramp = dark ? ['#9A4B2C', '#B5603A', '#CC7C54', '#EBC6AE'] : ['#CC7C54', '#B5603A', '#9A4B2C', '#632F1F']
  // Oldest first, matching the bins.
  return bins.value.map((year, i) => ({ year, color: ramp[ramp.length - 1 - i]! }))
})

const loading = computed(() => (graphPending.value || eventsPending.value) && !events.value.length)
</script>

<template>
  <AppPage
    id="timeline"
    title="Cronología y mapa"
  >
    <template #toolbar>
      <UDashboardToolbar>
        <template #left>
          <div class="w-60 shrink-0">
            <PersonPicker
              v-model="pickerValue"
              placeholder="Cronología de…"
            />
          </div>
          <USelect
            v-model="scope"
            :items="SCOPE_ITEMS"
            class="w-48 shrink-0"
            aria-label="Qué personas incluir"
          />
        </template>
        <template #right>
          <USelectMenu
            v-model="types"
            :items="TYPE_ITEMS"
            value-key="value"
            multiple
            placeholder="Todos los hechos"
            icon="i-lucide-filter"
            class="w-56 shrink-0"
            aria-label="Filtrar por tipo de hecho"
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
            <span>Primer hecho:</span>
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
            <span>· tamaño = nº de hechos</span>
          </div>
          <p v-if="map.unmapped || map.placeless">
            <template v-if="map.unmapped">
              {{ map.unmapped }} {{ map.unmapped === 1 ? 'hecho sin coordenadas' : 'hechos sin coordenadas' }} —
              <NuxtLink
                to="/lugares"
                class="text-primary hover:underline"
              >añade coordenadas en Lugares</NuxtLink><template v-if="map.placeless">
                ·
              </template>
            </template>
            <template v-if="map.placeless">
              {{ map.placeless }} sin lugar
            </template>
          </p>
        </div>
      </div>

      <div class="min-w-0">
        <UEmpty
          v-if="!filtered.length"
          icon="i-lucide-calendar-x"
          title="No hay hechos que mostrar"
          :description="events.length ? 'Prueba con otra persona, otro alcance o quita el filtro de tipos.' : 'Añade nacimientos, bautismos, matrimonios… desde la ficha de cada persona.'"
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
          {{ filtered.length }} {{ filtered.length === 1 ? 'hecho' : 'hechos' }} en {{ map.markers.length }} {{ map.markers.length === 1 ? 'lugar del mapa' : 'lugares del mapa' }}.
        </p>
      </div>
    </div>
  </AppPage>
</template>
