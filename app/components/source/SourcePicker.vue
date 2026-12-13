<script setup lang="ts">
import { SOURCE_KIND_LABELS } from '#shared/constants/domain'
import { foldText } from '#shared/utils/names'

/** Source selector; typing an unknown title offers to create the source in a modal. */
const model = defineModel<string | null | undefined>()
const { sources } = useSources()
const searchTerm = ref('')
const creating = ref<string | null>(null)
const selected = computed({
  get: () => model.value ?? undefined,
  set: (value: string | undefined) => { model.value = value ?? null }
})

const items = computed(() => {
  const q = foldText(searchTerm.value)
  return sources.value
    .filter(s => !q || foldText(`${s.title} ${s.repositoryName ?? ''} ${s.callNumber ?? ''}`).includes(q))
    .slice(0, 80)
    .map(s => ({ value: s.id, label: s.title, description: [SOURCE_KIND_LABELS[s.kind], s.repositoryName].filter(Boolean).join(' · ') }))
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
      placeholder="Elige una fuente…"
      :search-input="{ placeholder: 'Busca o crea una fuente…', icon: 'i-lucide-search' }"
      class="w-full"
      @create="(text: string) => (creating = text)"
    >
      <template #create-item-label="{ item }">
        Crear fuente «{{ item }}»
      </template>
      <template #empty>
        No hay fuentes
      </template>
    </USelectMenu>
    <UModal
      :open="creating !== null"
      title="Nueva fuente"
      @update:open="(open: boolean) => !open && (creating = null)"
    >
      <template #body>
        <SourceForm
          :initial-title="creating ?? ''"
          @saved="(source) => { model = source.id; creating = null }"
          @cancel="creating = null"
        />
      </template>
    </UModal>
  </div>
</template>
