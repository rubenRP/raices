<script setup lang="ts">
import { foldText } from '#shared/utils/names'

/** Place selector; typing an unknown name offers to create it in a modal. */
const model = defineModel<string | null | undefined>()
const props = withDefaults(defineProps<{ placeholder?: string }>(), { placeholder: 'Elige un lugar…' })

const { places } = usePlaces()
const searchTerm = ref('')
/** USelectMenu wants undefined for "nothing selected"; the API uses null. */
const selected = computed({
  get: () => model.value ?? undefined,
  set: (value: string | undefined) => { model.value = value ?? null }
})
const creating = ref<string | null>(null)

const items = computed(() => {
  const q = foldText(searchTerm.value)
  return places.value
    .filter(p => !q || foldText(placeLabel(p)).includes(q))
    .slice(0, 80)
    .map(p => ({ value: p.id, label: placeLabel(p), icon: p.latitude !== null ? 'i-lucide-map-pin' : 'i-lucide-map-pin-off' }))
})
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
      :placeholder="props.placeholder"
      :search-input="{ placeholder: 'Busca o crea un lugar…', icon: 'i-lucide-search' }"
      class="w-full"
      @create="(text: string) => (creating = text)"
    >
      <template #create-item-label="{ item }">
        Crear lugar «{{ item }}»
      </template>
      <template #empty>
        No hay lugares
      </template>
    </USelectMenu>
    <UModal
      :open="creating !== null"
      title="Nuevo lugar"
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
