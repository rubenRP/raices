<script setup lang="ts">
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  type TaskPriority,
  type TaskStatus
} from '#shared/constants/domain'
import type { ResearchTask } from '#shared/types/api'

/** Create or edit a research task. `defaults` pre-fills a new task (e.g. the person it is about). */
const props = defineProps<{
  task?: ResearchTask | null
  defaults?: { personId?: string | null, sourceId?: string | null, repositoryId?: string | null }
}>()
const emit = defineEmits<{ saved: [ResearchTask], cancel: [] }>()

const api = useApi()
const notify = useNotify()
const { repositories } = useRepositories()

const state = reactive({
  title: props.task?.title ?? '',
  details: props.task?.details ?? '',
  status: (props.task?.status ?? 'todo') as TaskStatus,
  priority: (props.task?.priority ?? 'normal') as TaskPriority,
  personId: props.task?.personId ?? props.defaults?.personId ?? null as string | null,
  repositoryId: props.task?.repositoryId ?? props.defaults?.repositoryId ?? undefined as string | undefined,
  sourceId: props.task?.sourceId ?? props.defaults?.sourceId ?? null as string | null,
  dueDate: props.task?.dueDate ?? '',
  result: props.task?.result ?? ''
})
const saving = ref(false)

const statusItems = TASK_STATUSES.map(s => ({ value: s, label: TASK_STATUS_LABELS[s] }))
const priorityItems = TASK_PRIORITIES.map(p => ({ value: p, label: TASK_PRIORITY_LABELS[p] }))
const repositoryItems = computed(() => repositories.value.map(r => ({ value: r.id, label: r.name })))

async function save() {
  if (!state.title.trim()) return
  saving.value = true
  try {
    const body = {
      ...state,
      repositoryId: state.repositoryId ?? null,
      dueDate: state.dueDate || null
    }
    const saved = props.task
      ? await api<ResearchTask>(`/api/tasks/${props.task.id}`, { method: 'PATCH', body })
      : await api<ResearchTask>('/api/tasks', { method: 'POST', body })
    await refreshNuxtData(['tasks', 'stats'])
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
      label="Qué hay que hacer"
      required
    >
      <UInput
        v-model="state.title"
        placeholder="Pedir el certificado literal de nacimiento de…"
        class="w-full"
        autofocus
      />
    </UFormField>
    <UFormField label="Detalles">
      <UTextarea
        v-model="state.details"
        :rows="2"
        autoresize
        class="w-full"
      />
    </UFormField>
    <div class="grid grid-cols-2 sm:grid-cols-3 gap-4">
      <UFormField label="Estado">
        <USelect
          v-model="state.status"
          :items="statusItems"
          class="w-full"
        />
      </UFormField>
      <UFormField label="Prioridad">
        <USelect
          v-model="state.priority"
          :items="priorityItems"
          class="w-full"
        />
      </UFormField>
      <UFormField
        label="Fecha límite"
        class="col-span-2 sm:col-span-1"
      >
        <UInput
          v-model="state.dueDate"
          type="date"
          class="w-full"
        />
      </UFormField>
    </div>
    <UFormField label="Persona">
      <PersonPicker v-model="state.personId" />
    </UFormField>
    <div class="grid sm:grid-cols-2 gap-4">
      <UFormField label="Archivo">
        <USelectMenu
          v-model="state.repositoryId"
          :items="repositoryItems"
          value-key="value"
          clear
          placeholder="Ninguno"
          class="w-full"
        >
          <template #empty>
            Añade archivos en Fuentes → Archivos
          </template>
        </USelectMenu>
      </UFormField>
      <UFormField label="Fuente">
        <SourcePicker v-model="state.sourceId" />
      </UFormField>
    </div>
    <UFormField
      label="Resultado"
      help="Qué encontraste, o por qué la descartas."
    >
      <UTextarea
        v-model="state.result"
        :rows="2"
        autoresize
        class="w-full"
      />
    </UFormField>
    <div class="flex justify-end gap-2">
      <UButton
        color="neutral"
        variant="ghost"
        label="Cancelar"
        @click="emit('cancel')"
      />
      <UButton
        type="submit"
        :loading="saving"
        :disabled="!state.title.trim()"
        :label="props.task ? 'Guardar tarea' : 'Crear tarea'"
      />
    </div>
  </form>
</template>
