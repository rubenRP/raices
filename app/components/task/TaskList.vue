<script setup lang="ts">
import type { TaskStatus } from '#shared/constants/domain'
import type { ResearchTask } from '#shared/types/api'

/**
 * Tasks in two groups, what is left to do and what waits for a reply, with the closed ones folded
 * below. The tasks page and the person page both use it, so tasks work the same in either place.
 */
const props = defineProps<{
  tasks: ResearchTask[]
  /** Person that new tasks are about, unless changed in the form. */
  personId?: string | null
  /** Leaves out the person of each task, on that person's own page. */
  hidePerson?: boolean
  /** Shown when no task is open. */
  empty?: string
}>()
const emit = defineEmits<{ changed: [] }>()

const api = useApi()
const notify = useNotify()
const toast = useToast()
const confirm = useConfirm()
const { t } = useI18n()

const groups = computed(() => {
  const open = props.tasks.filter(isTaskOpen)
  return [
    { key: 'todo', label: t('tasks.groups.todo'), tasks: open.filter(task => task.status !== 'waiting') },
    { key: 'waiting', label: t('tasks.groups.waiting'), tasks: open.filter(task => task.status === 'waiting') }
  ].filter(group => group.tasks.length).map(group => ({
    ...group,
    // Overdue ones first; the API already sorts the rest.
    tasks: [...group.tasks.filter(isTaskOverdue), ...group.tasks.filter(task => !isTaskOverdue(task))],
    overdue: group.tasks.filter(isTaskOverdue).length
  }))
})
const closed = computed(() => props.tasks.filter(task => !isTaskOpen(task)))
const showClosed = ref(false)

async function changed() {
  await refreshNuxtData(['tasks', 'stats'])
  emit('changed')
}

/* ---------------------------------- form ---------------------------------- */

const formOpen = ref(false)
const editing = ref<ResearchTask | null>(null)
const focusResult = ref(false)

/** Opens the form, on a task or on a new one. */
function start(task: ResearchTask | null, options: { result?: boolean } = {}) {
  editing.value = task
  focusResult.value = !!options.result
  formOpen.value = true
}

async function onSaved() {
  formOpen.value = false
  await changed()
  notify.success(t('tasks.saved'))
}

/* --------------------------------- actions -------------------------------- */

const STATUS_MESSAGES: Record<TaskStatus, string> = {
  todo: t('tasks.marked.todo'),
  in_progress: t('tasks.marked.todo'),
  waiting: t('tasks.marked.waiting'),
  done: t('tasks.marked.done'),
  cancelled: t('tasks.marked.cancelled')
}

/** The last message with buttons: they act on this list, so it goes when the list does. */
let actionToast: string | number | undefined
onBeforeUnmount(() => {
  if (actionToast !== undefined) toast.remove(actionToast)
})

async function patchStatus(id: string, status: TaskStatus) {
  try {
    const saved = await api<ResearchTask>(`/api/tasks/${id}`, { method: 'PATCH', body: { status } })
    await changed()
    return saved
  } catch (error) {
    notify.error(error)
    return null
  }
}

/** Closing a task offers to note what came of it, and to undo: it leaves the list at once. */
async function setStatus(task: ResearchTask, status: TaskStatus) {
  const previous = task.status
  const saved = await patchStatus(task.id, status)
  if (!saved) return
  actionToast = notify.success(STATUS_MESSAGES[status], isTaskOpen(saved)
    ? undefined
    : [
        { label: t('tasks.addResult'), color: 'neutral', variant: 'outline', onClick: () => start(saved, { result: true }) },
        { label: t('tasks.undo'), color: 'neutral', variant: 'ghost', onClick: () => { void patchStatus(task.id, previous) } }
      ])
}

async function remove(task: ResearchTask) {
  if (!await confirm({ title: t('tasks.deleteTitle'), description: task.title })) return
  try {
    await api(`/api/tasks/${task.id}`, { method: 'DELETE' })
    await changed()
    notify.success(t('tasks.deleted'))
  } catch (error) {
    notify.error(error, t('common.deleteFailed'))
  }
}

defineExpose({ start })
</script>

<template>
  <div class="space-y-6">
    <section
      v-for="group in groups"
      :key="group.key"
    >
      <h3 class="label-caps flex items-baseline gap-2">
        {{ group.label }}
        <span class="font-mono tracking-normal">{{ group.tasks.length }}</span>
        <span
          v-if="group.overdue"
          class="font-medium normal-case tracking-normal text-error"
        >{{ t('tasks.overdue', group.overdue) }}</span>
      </h3>
      <ul class="mt-1 divide-y divide-default">
        <TaskRow
          v-for="task in group.tasks"
          :key="task.id"
          :task="task"
          :hide-person="props.hidePerson"
          @edit="start(task)"
          @delete="remove(task)"
          @status="(status) => setStatus(task, status)"
        />
      </ul>
    </section>
    <p
      v-if="!groups.length && props.empty"
      class="text-sm text-dimmed"
    >
      {{ props.empty }}
    </p>

    <UCollapsible
      v-if="closed.length"
      v-model:open="showClosed"
    >
      <UButton
        :icon="showClosed ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
        :label="t('tasks.groups.closed', { n: closed.length })"
        color="neutral"
        variant="link"
        size="sm"
        class="px-0"
      />
      <template #content>
        <ul class="divide-y divide-default">
          <TaskRow
            v-for="task in closed"
            :key="task.id"
            :task="task"
            :hide-person="props.hidePerson"
            @edit="start(task)"
            @delete="remove(task)"
            @status="(status) => setStatus(task, status)"
          />
        </ul>
      </template>
    </UCollapsible>

    <UModal
      v-model:open="formOpen"
      :title="editing ? t('tasks.editTask') : t('tasks.newTask')"
    >
      <template #body>
        <TaskForm
          :task="editing"
          :person-id="props.personId"
          :focus-result="focusResult"
          @saved="onSaved"
          @cancel="formOpen = false"
        />
      </template>
    </UModal>
  </div>
</template>
