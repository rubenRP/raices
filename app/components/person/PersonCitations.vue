<script setup lang="ts">
import type { CitationView, EventView } from '#shared/types/api'
import { formatFuzzyDate } from '#shared/utils/dates'
import { enumLabel } from '#shared/utils/labels'

/**
 * Sources that back up what we know about the person: about the person in general or about one of
 * their events. `start(eventId?)` opens the form from outside (e.g. from the timeline).
 */
const props = defineProps<{
  personId: string
  /** In footnote order. */
  citations: CitationView[]
  events: EventView[]
  /** Footnote number of each citation, by citation id. */
  numbers?: Record<string, number>
}>()
const emit = defineEmits<{ changed: [] }>()

const api = useApi()
const notify = useNotify()
const confirm = useConfirm()
const { t } = useI18n()

const open = ref(false)
const editing = ref<CitationView | null>(null)
/** 'person' or an event id. */
const target = ref<string>('person')

const targetItems = computed(() => [
  { value: 'person', label: t('people.citations.targetPerson') },
  ...props.events.map(e => ({
    value: e.id,
    label: [enumLabel('eventType', e.type), e.value, formatFuzzyDate(e.date), e.place?.name].filter(Boolean).join(' · ')
  }))
])

function start(eventId?: string) {
  editing.value = null
  target.value = eventId ?? 'person'
  open.value = true
}

function edit(citation: CitationView) {
  editing.value = citation
  open.value = true
}

async function remove(citation: CitationView) {
  if (!await confirm({ title: t('people.citations.deleteTitle'), description: `${citation.sourceTitle}${citation.detail ? `, ${citation.detail}` : ''}` })) return
  try {
    await api(`/api/citations/${citation.id}`, { method: 'DELETE' })
    emit('changed')
  } catch (error) {
    notify.error(error, t('common.deleteFailed'))
  }
}

function saved() {
  open.value = false
  emit('changed')
}

defineExpose({ start })
</script>

<template>
  <div>
    <div
      v-if="props.citations.length"
      class="-mt-2.5 divide-y divide-default"
    >
      <SourceCitationCard
        v-for="c in props.citations"
        :key="c.id"
        :citation="c"
        :number="props.numbers?.[c.id]"
        show-source
        @edit="edit"
        @delete="remove"
      />
    </div>
    <p
      v-else
      class="text-sm text-dimmed"
    >
      {{ t('people.citations.empty') }}
    </p>

    <UModal
      v-model:open="open"
      :title="editing ? t('people.citations.edit') : t('people.citations.add')"
    >
      <template #body>
        <div class="space-y-4">
          <UFormField
            v-if="!editing"
            :label="t('people.citations.whatSupports')"
          >
            <USelect
              v-model="target"
              :items="targetItems"
              class="w-full"
            />
          </UFormField>
          <SourceCitationForm
            :key="editing?.id ?? target"
            :citation="editing"
            :person-id="!editing && target === 'person' ? props.personId : null"
            :event-id="!editing && target !== 'person' ? target : null"
            @saved="saved"
            @cancel="open = false"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>
