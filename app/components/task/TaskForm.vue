<script setup lang="ts">
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskPriority,
  type TaskStatus
} from '#shared/constants/domain'
import type { ResearchTask } from '#shared/types/api'
import { enumItems } from '#shared/utils/labels'

/** Create or edit a research task. `defaults` pre-fills a new task (e.g. the person it is about). */
const props = defineProps<{
  task?: ResearchTask | null
  defaults?: { personId?: string | null, sourceId?: string | null, repositoryId?: string | null }
}>()
const emit = defineEmits<{ saved: [ResearchTask], cancel: [] }>()

const api = useApi()
const notify = useNotify()
const { t } = useI18n()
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

const statusItems = enumItems('taskStatus', TASK_STATUSES)
const priorityItems = enumItems('taskPriority', TASK_PRIORITIES)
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
      :label="t('tasks.form.what')"
      required
    >
      <UInput
        v-model="state.title"
        :placeholder="t('tasks.form.whatPlaceholder')"
        class="w-full"
        autofocus
      />
    </UFormField>
    <UFormField :label="t('tasks.form.details')">
      <UTextarea
        v-model="state.details"
        :rows="2"
        autoresize
        class="w-full"
      />
    </UFormField>
    <div class="grid grid-cols-2 sm:grid-cols-3 gap-4">
      <UFormField :label="t('tasks.form.status')">
        <USelect
          v-model="state.status"
          :items="statusItems"
          class="w-full"
        />
      </UFormField>
      <UFormField :label="t('tasks.form.priority')">
        <USelect
          v-model="state.priority"
          :items="priorityItems"
          class="w-full"
        />
      </UFormField>
      <UFormField
        :label="t('tasks.form.dueDate')"
        class="col-span-2 sm:col-span-1"
      >
        <UInput
          v-model="state.dueDate"
          type="date"
          class="w-full"
        />
      </UFormField>
    </div>
    <UFormField :label="t('common.person')">
      <PersonPicker v-model="state.personId" />
    </UFormField>
    <div class="grid sm:grid-cols-2 gap-4">
      <UFormField :label="t('sources.fields.repository')">
        <USelectMenu
          v-model="state.repositoryId"
          :items="repositoryItems"
          value-key="value"
          clear
          :placeholder="t('tasks.form.noRepository')"
          class="w-full"
        >
          <template #empty>
            {{ t('tasks.form.noRepositories') }}
          </template>
        </USelectMenu>
      </UFormField>
      <UFormField :label="t('common.source')">
        <SourcePicker v-model="state.sourceId" />
      </UFormField>
    </div>
    <UFormField
      :label="t('tasks.form.result')"
      :help="t('tasks.form.resultHelp')"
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
        :label="t('common.cancel')"
        @click="emit('cancel')"
      />
      <UButton
        type="submit"
        :loading="saving"
        :disabled="!state.title.trim()"
        :label="props.task ? t('tasks.form.save') : t('tasks.form.create')"
      />
    </div>
  </form>
</template>
