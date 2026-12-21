<script setup lang="ts">
import type { Place, PlaceSuggestion } from '#shared/types/api'
import { isDefaultCountry } from '#shared/utils/places'

/**
 * Create or edit a place by hand. "Find on map" looks the name up (CartoCiudad in Spain,
 * OpenStreetMap abroad) and fills municipality, province, country and coordinates from the
 * result you pick. Emits the saved place.
 */
const props = defineProps<{ place?: Place | null, initialName?: string }>()
const emit = defineEmits<{ saved: [Place], cancel: [] }>()

const api = useApi()
const { t } = useI18n()
const notify = useNotify()
const { defaultCountry } = useAppSettings()

const state = reactive({
  name: props.place?.name ?? props.initialName ?? '',
  parish: props.place?.parish ?? '',
  municipality: props.place?.municipality ?? '',
  province: props.place?.province ?? '',
  country: props.place?.country ?? defaultCountry.value,
  latitude: props.place?.latitude ?? null as number | null,
  longitude: props.place?.longitude ?? null as number | null,
  notes: props.place?.notes ?? ''
})
// A new place takes the default country, which may arrive after the form opens.
if (!props.place) {
  watch(defaultCountry, (value, old) => {
    if (state.country === old) state.country = value
  })
}
const saving = ref(false)
const searching = ref(false)
const candidates = ref<PlaceSuggestion[]>([])

async function lookup() {
  const q = state.name.trim()
  if (q.length < 2) return
  searching.value = true
  try {
    candidates.value = await api<PlaceSuggestion[]>('/api/geocode', { query: { q } })
    if (!candidates.value.length) notify.error({ statusMessage: t('places.form.notFoundOnMap') }, t('places.form.noResults'))
  } catch (error) {
    notify.error(error, t('places.form.searchFailed'))
  } finally {
    searching.value = false
  }
}

function candidateDetail(c: PlaceSuggestion): string {
  const where = c.detail ?? [c.municipality, c.province].filter(v => v && v !== c.name).join(', ')
  return [c.kind, where, isDefaultCountry(c.country, defaultCountry.value) ? '' : c.country].filter(Boolean).join(' · ')
}

async function pick(c: PlaceSuggestion) {
  candidates.value = []
  state.municipality = c.municipality ?? ''
  state.province = c.province ?? ''
  state.country = c.country || state.country
  let coords = c.latitude !== null && c.longitude !== null ? { latitude: c.latitude, longitude: c.longitude } : null
  if (!coords) {
    searching.value = true
    try {
      coords = await api<{ latitude: number, longitude: number } | null>('/api/geocode/resolve', { query: { ref: c.ref } })
    } catch (error) {
      notify.error(error, t('places.form.coordinatesFailed'))
    } finally {
      searching.value = false
    }
  }
  if (coords) {
    state.latitude = Math.round(coords.latitude * 1e6) / 1e6
    state.longitude = Math.round(coords.longitude * 1e6) / 1e6
  }
}

async function save() {
  if (!state.name.trim()) return
  saving.value = true
  try {
    const body = { ...state, latitude: state.latitude ?? null, longitude: state.longitude ?? null }
    const saved = props.place
      ? await api<Place>(`/api/places/${props.place.id}`, { method: 'PATCH', body })
      : await api<Place>('/api/places', { method: 'POST', body })
    await refreshNuxtData('places')
    emit('saved', saved)
  } catch (error) {
    notify.error(error)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form
    class="space-y-4"
    @submit.prevent="save"
  >
    <UFormField
      :label="t('common.name')"
      required
    >
      <UInput
        v-model="state.name"
        :placeholder="t('places.form.namePlaceholder')"
        class="w-full"
        autofocus
      />
    </UFormField>
    <div class="grid sm:grid-cols-2 gap-4">
      <UFormField :label="t('places.municipality')">
        <UInput
          v-model="state.municipality"
          :placeholder="t('places.form.municipalityPlaceholder')"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="t('places.province')">
        <UInput
          v-model="state.province"
          :placeholder="t('places.form.provincePlaceholder')"
          class="w-full"
        />
      </UFormField>
      <UFormField
        :label="t('places.parish')"
        :help="t('places.form.parishHelp')"
      >
        <UInput
          v-model="state.parish"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="t('places.country')">
        <UInput
          v-model="state.country"
          class="w-full"
        />
      </UFormField>
    </div>
    <div class="grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
      <UFormField :label="t('places.form.latitude')">
        <UInputNumber
          v-model="state.latitude"
          :step="0.000001"
          :format-options="{ maximumFractionDigits: 6 }"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="t('places.form.longitude')">
        <UInputNumber
          v-model="state.longitude"
          :step="0.000001"
          :format-options="{ maximumFractionDigits: 6 }"
          class="w-full"
        />
      </UFormField>
      <UButton
        icon="i-lucide-map-pinned"
        color="neutral"
        variant="outline"
        :loading="searching"
        :disabled="state.name.trim().length < 2"
        :label="t('places.form.findOnMap')"
        @click="lookup"
      />
    </div>
    <div
      v-if="candidates.length"
      class="rounded-md border border-default divide-y divide-default"
    >
      <button
        v-for="c in candidates"
        :key="c.ref"
        type="button"
        class="block w-full text-left px-3 py-2 text-sm hover:bg-elevated"
        @click="pick(c)"
      >
        <span class="block font-medium text-highlighted">{{ c.name }}</span>
        <span class="block text-xs text-muted">{{ candidateDetail(c) }}</span>
      </button>
    </div>
    <UFormField :label="t('common.notes')">
      <UTextarea
        v-model="state.notes"
        :rows="2"
        autoresize
        class="w-full"
      />
    </UFormField>
    <div class="flex justify-end gap-2">
      <UButton
        color="neutral"
        variant="ghost"
        :label="t('common.cancel')"
        @click="emit('cancel')"
      />
      <UButton
        type="submit"
        :loading="saving"
        :disabled="!state.name.trim()"
        :label="t('places.form.save')"
      />
    </div>
  </form>
</template>
