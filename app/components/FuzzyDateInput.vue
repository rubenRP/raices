<script setup lang="ts">
import { formatFuzzyDate, parseFuzzyDate, type FuzzyDate } from '#shared/utils/dates'

/**
 * Free-text date field that understands "hacia 1750", "antes de 1730", "entre 1715 y 1720",
 * "12/03/1890"… and shows how it will be saved.
 */
const model = defineModel<FuzzyDate | null>({ default: null })
const props = defineProps<{ placeholder?: string }>()
const emit = defineEmits<{ 'update:valid': [boolean] }>()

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
      :placeholder="props.placeholder ?? 'Ej.: 12/03/1890, hacia 1750, antes de 1730'"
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
        No entiendo esa fecha. Prueba «1890», «marzo de 1890», «h. 1750» o «entre 1715 y 1720».
      </template>
      <template v-else-if="parsed">
        Se guardará como: {{ formatFuzzyDate(parsed, 'long') }}
      </template>
      <template v-else>
        Admite fechas aproximadas: hacia, antes de, después de, entre… y…
      </template>
    </p>
  </div>
</template>
