<script setup lang="ts">
import { EVENT_TYPE_LABELS } from '#shared/constants/domain'
import type { CitationView, EventView } from '#shared/types/api'
import { formatFuzzyDate } from '#shared/utils/dates'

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

const open = ref(false)
const editing = ref<CitationView | null>(null)
/** 'person' or an event id. */
const target = ref<string>('person')

const targetItems = computed(() => [
  { value: 'person', label: 'La persona en general' },
  ...props.events.map(e => ({
    value: e.id,
    label: [EVENT_TYPE_LABELS[e.type], e.value, formatFuzzyDate(e.date), e.place?.name].filter(Boolean).join(' · ')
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
  if (!await confirm({ title: '¿Eliminar esta cita?', description: `${citation.sourceTitle}${citation.detail ? `, ${citation.detail}` : ''}` })) return
  try {
    await api(`/api/citations/${citation.id}`, { method: 'DELETE' })
    emit('changed')
  } catch (error) {
    notify.error(error, 'No se ha podido eliminar')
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
      Todavía no hay fuentes. Anota de qué partida, acta o padrón sale cada dato.
    </p>

    <UModal
      v-model:open="open"
      :title="editing ? 'Editar cita' : 'Añadir fuente'"
    >
      <template #body>
        <div class="space-y-4">
          <UFormField
            v-if="!editing"
            label="¿Qué respalda?"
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
