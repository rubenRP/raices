<script setup lang="ts">
import { CITATION_QUALITIES, type CitationQuality } from '#shared/constants/domain'
import type { CitationView } from '#shared/types/api'
import { enumItems } from '#shared/utils/labels'

/**
 * Create or edit a citation: which source supports a fact, where in it, and its transcription.
 * When creating, give exactly one target (personId, eventId or familyId).
 */
const props = defineProps<{
  citation?: CitationView | null
  personId?: string | null
  eventId?: string | null
  familyId?: string | null
  sourceId?: string | null
}>()
const emit = defineEmits<{ saved: [CitationView], cancel: [] }>()

const api = useApi()
const notify = useNotify()
const { t } = useI18n()
const state = reactive({
  sourceId: props.citation?.sourceId ?? props.sourceId ?? null as string | null,
  detail: props.citation?.detail ?? '',
  transcription: props.citation?.transcription ?? '',
  quality: (props.citation?.quality ?? 'primary') as CitationQuality,
  notes: props.citation?.notes ?? ''
})
const saving = ref(false)
const qualityItems = enumItems('citationQuality', CITATION_QUALITIES)

async function save() {
  if (!state.sourceId) return
  saving.value = true
  try {
    const saved = props.citation
      ? await api<CitationView>(`/api/citations/${props.citation.id}`, { method: 'PATCH', body: state })
      : await api<CitationView>('/api/citations', {
          method: 'POST',
          body: { ...state, personId: props.personId ?? null, eventId: props.eventId ?? null, familyId: props.familyId ?? null }
        })
    await refreshNuxtData('sources')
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
      :label="t('common.source')"
      required
    >
      <SourcePicker v-model="state.sourceId" />
    </UFormField>
    <div class="grid sm:grid-cols-2 gap-4">
      <UFormField
        :label="t('sources.citationForm.where')"
        :help="t('sources.citationForm.whereHelp')"
      >
        <UInput
          v-model="state.detail"
          :placeholder="t('sources.citationForm.wherePlaceholder')"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="t('sources.citationForm.quality')">
        <USelect
          v-model="state.quality"
          :items="qualityItems"
          class="w-full"
        />
      </UFormField>
    </div>
    <UFormField :label="t('sources.citationForm.transcription')">
      <UTextarea
        v-model="state.transcription"
        :rows="5"
        autoresize
        :placeholder="t('sources.citationForm.transcriptionPlaceholder')"
        class="w-full font-serif"
      />
    </UFormField>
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
        :disabled="!state.sourceId"
        :label="t('sources.citationForm.save')"
      />
    </div>
  </form>
</template>
