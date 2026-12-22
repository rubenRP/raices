<script setup lang="ts">
import { enumLabel } from '#shared/utils/labels'
import { foldText } from '#shared/utils/names'

/** Source selector; typing an unknown title offers to create the source in a modal. */
const model = defineModel<string | null | undefined>()
const { t } = useI18n()
const { sources } = useSources()
const searchTerm = ref('')
const creating = ref<string | null>(null)
const selected = computed({
  get: () => model.value ?? undefined,
  set: (value: string | undefined) => { model.value = value ?? null }
})
/**
 * What the button shows. Looked up outside `items`, which is filtered and capped: USelectMenu
 * would show the raw id of a value missing from it.
 */
const current = computed(() => (model.value ? sources.value.find(s => s.id === model.value) : undefined))

const items = computed(() => {
  const q = foldText(searchTerm.value)
  return sources.value
    .filter(s => !q || foldText(`${s.title} ${s.repositoryName ?? ''} ${s.callNumber ?? ''}`).includes(q))
    .slice(0, 80)
    .map(s => ({ value: s.id, label: s.title, description: [enumLabel('sourceKind', s.kind), s.repositoryName].filter(Boolean).join(' · ') }))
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
      :search-input="{ placeholder: t('sources.picker.searchPlaceholder'), icon: 'i-lucide-search' }"
      class="w-full"
      @create="(text: string) => (creating = text)"
    >
      <template #default="{ ui }">
        <span
          v-if="current"
          :class="ui.value()"
        >{{ current.title }}</span>
        <span
          v-else
          :class="ui.placeholder()"
        >{{ t('sources.picker.placeholder') }}</span>
      </template>
      <template #create-item-label="{ item }">
        {{ t('sources.picker.create', { name: item }) }}
      </template>
      <template #empty>
        {{ t('sources.picker.empty') }}
      </template>
    </USelectMenu>
    <UModal
      :open="creating !== null"
      :title="t('sources.picker.newSource')"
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
