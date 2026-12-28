<script setup lang="ts">
import type { PersonListItem } from '#shared/types/api'
import { lifeSpan } from '#shared/utils/format'
import { displayName } from '#shared/utils/names'
import { matchedOtherName, matchesPerson } from '#shared/utils/search'

/**
 * Searchable person selector (accent-insensitive, other names included). With `allowCreate`, typing a name that does not
 * exist offers "Crear …" / "Create …" and emits `create` with the typed text.
 */
const model = defineModel<string | null | undefined>()
const props = withDefaults(defineProps<{
  placeholder?: string
  exclude?: string[]
  allowCreate?: boolean
}>(), { placeholder: undefined, exclude: () => [], allowCreate: false })
const emit = defineEmits<{ create: [text: string] }>()
const { t } = useI18n()

const { persons, byId } = usePersons()
const searchTerm = ref('')
/** USelectMenu wants undefined for "nothing selected"; the API uses null. */
const selected = computed({
  get: () => model.value ?? undefined,
  set: (value: string | undefined) => { model.value = value ?? null }
})
/**
 * What the button shows. Looked up outside `items`, which is filtered and capped: USelectMenu
 * would show the raw id of a value missing from it.
 */
const current = computed(() => (model.value ? byId.value.get(model.value) : undefined))

const items = computed(() => {
  const excluded = new Set(props.exclude)
  return persons.value
    .filter(p => !excluded.has(p.id) && matchesPerson(p, searchTerm.value))
    .slice(0, 80)
    .map(p => ({ value: p.id, label: displayName(p), description: detail(p), person: p }))
})

function detail(p: PersonListItem): string | undefined {
  const otherName = matchedOtherName(p, searchTerm.value)
  return [lifeSpan(p), otherName && t('people.alsoNamed', { name: otherName })].filter(Boolean).join(' · ') || undefined
}
</script>

<template>
  <USelectMenu
    v-model="selected"
    v-model:search-term="searchTerm"
    :items="items"
    value-key="value"
    ignore-filter
    :create-item="props.allowCreate ? 'always' : false"
    :search-input="{ placeholder: t('people.picker.searchPlaceholder'), icon: 'i-lucide-search' }"
    class="w-full"
    @create="(text: string) => emit('create', text)"
  >
    <template #default="{ ui }">
      <span
        v-if="current"
        :class="ui.value()"
      >{{ displayName(current) }}</span>
      <span
        v-else
        :class="ui.placeholder()"
      >{{ props.placeholder ?? t('people.picker.placeholder') }}</span>
    </template>
    <template #item-leading="{ item }">
      <PersonAvatar
        :person="item.person"
        size="xs"
      />
    </template>
    <template #create-item-label="{ item }">
      {{ t('people.picker.create', { name: item }) }}
    </template>
    <template #empty>
      {{ t('people.picker.empty') }}
    </template>
  </USelectMenu>
</template>
