<script setup lang="ts">
import { formatFuzzyDate, parseFuzzyDate, type FuzzyDate } from '#shared/utils/dates'

/**
 * Free-text date field that understands "hacia 1750", "about 1750", "antes de 1730", "between 1715
 * and 1720", "12/03/1890"… in either language, and shows how it will be saved.
 */
const model = defineModel<FuzzyDate | null>({ default: null })
const props = defineProps<{ placeholder?: string }>()
const emit = defineEmits<{ 'update:valid': [boolean] }>()
const { t } = useI18n()

const text = ref(formatFuzzyDate(model.value, 'long'))
watch(model, (value) => {
  if (formatFuzzyDate(parseFuzzyDate(text.value)) !== formatFuzzyDate(value)) text.value = formatFuzzyDate(value, 'long')
})

const parsed = computed(() => parseFuzzyDate(text.value))
const invalid = computed(() => text.value.trim() !== '' && !parsed.value)

watch(text, () => {
  emit('update:valid', !invalid.value)
  if (!invalid.value) model.value = parsed.value
})
</script>

<template>
  <div class="space-y-1">
    <UInput
      v-model="text"
      :placeholder="props.placeholder ?? t('dates.placeholder')"
      :color="invalid ? 'error' : undefined"
      :highlight="invalid"
      icon="i-lucide-calendar"
      class="w-full"
    />
    <p
      class="text-xs"
      :class="invalid ? 'text-error' : 'text-dimmed'"
    >
      <template v-if="invalid">
        {{ t('dates.notUnderstood') }}
      </template>
      <template v-else-if="parsed">
        {{ t('dates.willSaveAs', { date: formatFuzzyDate(parsed, 'long') }) }}
      </template>
      <template v-else>
        {{ t('dates.hint') }}
      </template>
    </p>
  </div>
</template>
