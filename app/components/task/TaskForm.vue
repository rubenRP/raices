<script setup lang="ts">
import type { ResearchTask } from '#shared/types/api'

/**
 * Create or edit a research task. A new one only asks for what is known when noting it down; the
 * result appears once the task is closed. The status changes in the list, not here.
 */
const props = defineProps<{
  task?: ResearchTask | null
  /** Person a new task is about. */
  personId?: string | null
  /** Start on the result, to note what came of a task just closed. */
  focusResult?: boolean
}>()
const emit = defineEmits<{ saved: [ResearchTask], cancel: [] }>()

const api = useApi()
const notify = useNotify()
const { t } = useI18n()
const { repositories } = useRepositories()

const state = reactive({
  title: props.task?.title ?? '',
  details: props.task?.details ?? '',
  important: props.task?.priority === 'high',
  personId: (props.task ? props.task.personId : props.personId) ?? null as string | null,
  repositoryId: props.task?.repositoryId ?? undefined as string | undefined,
  sourceId: props.task?.sourceId ?? null as string | null,
  dueDate: props.task?.dueDate ?? '',
  result: props.task?.result ?? ''
})
const saving = ref(false)
const showMore = ref(!!(props.task?.repositoryId || props.task?.sourceId))
const showResult = !!props.task && (!isTaskOpen(props.task) || !!props.task.result)

const repositoryItems = computed(() => repositories.value.map(r => ({ value: r.id, label: r.name })))

async function save() {
  if (!state.title.trim()) return
  saving.value = true
  try {
    const { important, ...fields } = state
    const body = {
      ...fields,
      priority: important ? 'high' : 'normal',
      repositoryId: state.repositoryId ?? null,
      dueDate: state.dueDate || null
    }
    const saved = props.task
      ? await api<ResearchTask>(`/api/tasks/${props.task.id}`, { method: 'PATCH', body })
      : await api<ResearchTask>('/api/tasks', { method: 'POST', body })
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
        :autofocus="!props.focusResult"
      />
    </UFormField>
    <UFormField
      v-if="showResult"
      :label="t('tasks.form.result')"
      :help="t('tasks.form.resultHelp')"
    >
      <UTextarea
        v-model="state.result"
        :rows="2"
        autoresize
        class="w-full"
        :autofocus="props.focusResult"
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
    <UFormField :label="t('common.person')">
      <PersonPicker v-model="state.personId" />
    </UFormField>
    <div class="grid sm:grid-cols-2 gap-4 items-end">
      <UFormField :label="t('tasks.form.dueDate')">
        <UInput
          v-model="state.dueDate"
          type="date"
          class="w-full"
        />
      </UFormField>
      <UCheckbox
        v-model="state.important"
        :label="t('tasks.important')"
        class="sm:pb-1.5"
      />
    </div>
    <UCollapsible v-model:open="showMore">
      <UButton
        :icon="showMore ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
        :label="t('tasks.form.more')"
        color="neutral"
        variant="link"
        size="sm"
        class="px-0"
      />
      <template #content>
        <div class="grid sm:grid-cols-2 gap-4 pt-2">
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
      </template>
    </UCollapsible>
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
