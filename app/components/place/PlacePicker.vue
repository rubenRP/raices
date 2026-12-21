<script setup lang="ts">
import type { SelectMenuItem } from '@nuxt/ui'
import type { Place, PlaceSuggestion } from '#shared/types/api'
import { foldText } from '#shared/utils/names'
import { isDefaultCountry, isSamePlace } from '#shared/utils/places'

/**
 * Place selector. As you type it lists your saved places and suggestions from the map
 * (CartoCiudad in Spain, OpenStreetMap abroad); picking a suggestion saves it as a place with
 * municipality, province, country and coordinates, or reuses the one already saved. Places the
 * map does not know (a lost hamlet, a hermitage) can still be created by hand.
 */
const model = defineModel<string | null | undefined>()
const props = defineProps<{ placeholder?: string }>()

const SUGGESTION = 'suggestion:'

const api = useApi()
const { t } = useI18n()
const notify = useNotify()
const { places } = usePlaces()
const { defaultCountry } = useAppSettings()
const searchTerm = ref('')
const suggestions = ref<PlaceSuggestion[]>([])
/** Every suggestion shown so far, by ref: picking one must not depend on the current list. */
const seen = new Map<string, PlaceSuggestion>()
const searching = ref(false)
const importing = ref(false)
const creating = ref<string | null>(null)

let timer: ReturnType<typeof setTimeout> | undefined
let lastRequest = 0
watch(searchTerm, (term) => {
  clearTimeout(timer)
  const q = term.trim()
  if (q.length < 3) {
    lastRequest++
    suggestions.value = []
    searching.value = false
    return
  }
  searching.value = true
  timer = setTimeout(async () => {
    const request = ++lastRequest
    try {
      const found = await api<PlaceSuggestion[]>('/api/geocode', { query: { q } })
      for (const s of found) seen.set(s.ref, s)
      if (request === lastRequest) suggestions.value = found
    } catch {
      // The map search is a convenience: saved places and "create by hand" keep working.
      if (request === lastRequest) suggestions.value = []
    } finally {
      if (request === lastRequest) searching.value = false
    }
  }, 350)
})
onBeforeUnmount(() => clearTimeout(timer))

function suggestionDetail(s: PlaceSuggestion): string {
  const where = s.detail ?? [s.municipality, s.province].filter(v => v && v !== s.name).join(', ')
  return [s.kind, where, isDefaultCountry(s.country, defaultCountry.value) ? '' : s.country].filter(Boolean).join(' · ')
}

const items = computed<SelectMenuItem[][]>(() => {
  const q = foldText(searchTerm.value)
  const saved = places.value
    .filter(p => p.id === model.value || !q || foldText(placeLabel(p)).includes(q))
    .slice(0, 60)
  const current = places.value.find(p => p.id === model.value)
  if (current && !saved.includes(current)) saved.unshift(current)

  const fresh = suggestions.value.filter(s => !places.value.some(p => isSamePlace(p, s, defaultCountry.value)))

  const groups: SelectMenuItem[][] = []
  if (saved.length) {
    groups.push([
      { type: 'label' as const, label: t('places.picker.yourPlaces') },
      ...saved.map(p => ({ value: p.id, label: placeLabel(p), icon: p.latitude !== null ? 'i-lucide-map-pin' : 'i-lucide-map-pin-off' }))
    ])
  }
  if (fresh.length) {
    groups.push([
      { type: 'label' as const, label: t('places.picker.mapSuggestions') },
      ...fresh.map(s => ({ value: `${SUGGESTION}${s.ref}`, label: s.name, description: suggestionDetail(s), icon: 'i-lucide-map-pin-plus' }))
    ])
  }
  return groups
})

/**
 * Always null rather than undefined when empty: Reka's combobox treats an undefined value as
 * uncontrolled, keeps its own copy and reports changes a tick later, after the search term (and
 * with it the suggestion list) has been reset. It would then show the raw "suggestion:…" value.
 */
const selected = computed({
  get: () => model.value ?? null,
  set: (value: string | null | undefined) => {
    if (value?.startsWith(SUGGESTION)) {
      const suggestion = seen.get(value.slice(SUGGESTION.length))
      if (suggestion) void importSuggestion(suggestion)
      return
    }
    model.value = value ?? null
  }
})

async function importSuggestion(s: PlaceSuggestion) {
  importing.value = true
  try {
    const place = await api<Place>('/api/places/import', {
      method: 'POST',
      body: { ref: s.ref, name: s.name, municipality: s.municipality, province: s.province, country: s.country, latitude: s.latitude, longitude: s.longitude }
    })
    await refreshNuxtData('places')
    model.value = place.id
  } catch (error) {
    notify.error(error, t('places.picker.saveFailed'))
  } finally {
    importing.value = false
  }
}
</script>

<template>
  <div>
    <USelectMenu
      v-model="selected"
      v-model:search-term="searchTerm"
      :items="items"
      value-key="value"
      ignore-filter
      create-item="always"
      clear
      :loading="searching || importing"
      :placeholder="props.placeholder ?? t('places.picker.placeholder')"
      :search-input="{ placeholder: t('places.picker.searchPlaceholder'), icon: 'i-lucide-search' }"
      class="w-full"
      @create="(text: string) => (creating = text)"
    >
      <template #create-item-label="{ item }">
        {{ t('places.picker.createByHand', { name: item }) }}
      </template>
      <template #empty>
        {{ searching ? t('places.picker.searchingMap') : t('places.picker.noPlaces') }}
      </template>
    </USelectMenu>
    <UModal
      :open="creating !== null"
      :title="t('places.newPlace')"
      @update:open="(open: boolean) => !open && (creating = null)"
    >
      <template #body>
        <PlaceForm
          :initial-name="creating ?? ''"
          @saved="(place) => { model = place.id; creating = null }"
          @cancel="creating = null"
        />
      </template>
    </UModal>
  </div>
</template>
