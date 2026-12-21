<script setup lang="ts">
import {
  TASK_PRIORITIES,
  type TaskPriority,
  type TaskStatus
} from '#shared/constants/domain'
import type { ResearchTask } from '#shared/types/api'
import { enumItems, enumLabel } from '#shared/utils/labels'
import { foldText } from '#shared/utils/names'

const api = useApi()
const notify = useNotify()
const confirm = useConfirm()
const { tasks, pending, refresh } = useTasks()
const { t } = useI18n()

const search = ref('')
const priority = ref<TaskPriority | 'all'>('all')
const personId = ref<string | null>(null)
const priorityItems = [
  { value: 'all', label: t('tasks.anyPriority') },
  ...enumItems('taskPriority', TASK_PRIORITIES)
]
const hasFilters = computed(() => !!search.value || priority.value !== 'all' || !!personId.value)

const filtered = computed(() => {
  const q = foldText(search.value)
  return tasks.value.filter(task =>
    (priority.value === 'all' || task.priority === priority.value)
    && (!personId.value || task.personId === personId.value)
    && (!q || foldText([task.title, task.details, task.result, task.personName, task.repositoryName, task.sourceTitle].filter(Boolean).join(' ')).includes(q))
  )
})

const ACTIVE = ['todo', 'in_progress', 'waiting'] as const
const CLOSED: TaskStatus[] = ['done', 'cancelled']
const byStatus = computed(() => {
  const map = new Map<TaskStatus, ResearchTask[]>()
  for (const task of filtered.value) map.set(task.status, [...(map.get(task.status) ?? []), task])
  return map
})
const closedOpen = reactive<Record<string, boolean>>({ done: false, cancelled: false })
const overdueCount = computed(() => tasks.value.filter(isTaskOverdue).length)

/* --------------------------------- editing -------------------------------- */

const modal = ref<{ task: ResearchTask | null } | null>(null)

async function setStatus(task: ResearchTask, status: TaskStatus) {
  try {
    await api(`/api/tasks/${task.id}`, { method: 'PATCH', body: { status } })
    await Promise.all([refresh(), refreshNuxtData('stats')])
    notify.success(t('tasks.markedAs', { status: enumLabel('taskStatus', status).toLowerCase() }))
  } catch (error) {
    notify.error(error)
  }
}

async function remove(task: ResearchTask) {
  const ok = await confirm({ title: t('tasks.deleteTitle'), description: task.title })
  if (!ok) return
  try {
    await api(`/api/tasks/${task.id}`, { method: 'DELETE' })
    await Promise.all([refresh(), refreshNuxtData('stats')])
    notify.success(t('tasks.deleted'))
  } catch (error) {
    notify.error(error, t('common.deleteFailed'))
  }
}

async function onSaved() {
  modal.value = null
  await refresh()
  notify.success(t('tasks.saved'))
}

/* ------------------------------ suggested tasks ---------------------------- */

/**
 * First steps of a research plan, offered on an empty board. The Spanish ones point to Spanish
 * records (Registro Civil, Catastro de Ensenada).
 */
const SUGGESTED = ([
  ['certificates', 'high'],
  ['archive', 'normal'],
  ['survey', 'normal']
] as const).map(([key, priority]) => ({
  title: t(`tasks.suggested.${key}.title`),
  details: t(`tasks.suggested.${key}.details`),
  priority
}))
const seeding = ref(false)

async function addSuggested() {
  seeding.value = true
  try {
    for (const task of SUGGESTED) await api('/api/tasks', { method: 'POST', body: task })
    await Promise.all([refresh(), refreshNuxtData('stats')])
    notify.success(t('tasks.suggestedAdded'))
  } catch (error) {
    notify.error(error)
    await refresh()
  } finally {
    seeding.value = false
  }
}
</script>

<template>
  <AppPage
    id="tasks"
    :title="t('tasks.title')"
  >
    <template #actions>
      <UButton
        icon="i-lucide-plus"
        :label="t('tasks.newTask')"
        @click="modal = { task: null }"
      />
    </template>

    <div
      v-if="pending && !tasks.length"
      class="grid lg:grid-cols-3 gap-4"
    >
      <USkeleton
        v-for="i in 3"
        :key="i"
        class="h-48"
      />
    </div>

    <UEmpty
      v-else-if="!tasks.length"
      icon="i-lucide-list-checks"
      :title="t('tasks.emptyTitle')"
      :description="t('tasks.emptyDescription')"
      class="max-w-2xl mx-auto"
    >
      <template #actions>
        <div class="w-full space-y-4">
          <ul class="text-left text-sm space-y-2">
            <li
              v-for="task in SUGGESTED"
              :key="task.title"
              class="flex gap-2"
            >
              <UIcon
                name="i-lucide-circle"
                class="size-4 mt-0.5 text-muted shrink-0"
              />
              <span>
                <span class="font-medium text-highlighted">{{ task.title }}</span>
                <span class="block text-muted">{{ task.details }}</span>
              </span>
            </li>
          </ul>
          <div class="flex flex-wrap justify-center gap-2">
            <UButton
              icon="i-lucide-list-plus"
              :label="t('tasks.addSuggested')"
              :loading="seeding"
              @click="addSuggested"
            />
            <UButton
              icon="i-lucide-plus"
              :label="t('tasks.createAnother')"
              color="neutral"
              variant="outline"
              @click="modal = { task: null }"
            />
          </div>
        </div>
      </template>
    </UEmpty>

    <div
      v-else
      class="space-y-6"
    >
      <!-- Filters -->
      <div class="flex flex-col md:flex-row gap-2">
        <UInput
          v-model="search"
          icon="i-lucide-search"
          :placeholder="t('tasks.searchPlaceholder')"
          class="flex-1"
        />
        <USelect
          v-model="priority"
          :items="priorityItems"
          class="md:w-48"
        />
        <div class="md:w-64">
          <PersonPicker
            v-model="personId"
            :placeholder="t('tasks.anyPerson')"
          />
        </div>
        <UButton
          v-if="hasFilters"
          icon="i-lucide-x"
          :label="t('tasks.clearFilters')"
          color="neutral"
          variant="ghost"
          @click="search = ''; priority = 'all'; personId = null"
        />
      </div>

      <UAlert
        v-if="overdueCount"
        icon="i-lucide-alarm-clock"
        color="error"
        variant="subtle"
        :title="t('tasks.overdue', overdueCount)"
      />

      <!-- Active columns -->
      <div class="grid lg:grid-cols-3 gap-4 items-start">
        <section
          v-for="status in ACTIVE"
          :key="status"
          class="rounded-xl bg-muted/60 p-3 space-y-2"
        >
          <h2 class="flex items-center justify-between px-1 text-sm font-semibold text-toned font-sans">
            {{ enumLabel('taskStatus', status) }}
            <span class="text-xs font-normal text-muted tabular-nums">{{ byStatus.get(status)?.length ?? 0 }}</span>
          </h2>
          <TaskCard
            v-for="task in byStatus.get(status) ?? []"
            :key="task.id"
            :task="task"
            @edit="(task) => (modal = { task })"
            @delete="remove"
            @status="setStatus"
          />
          <p
            v-if="!byStatus.get(status)?.length"
            class="px-1 py-3 text-xs text-dimmed italic"
          >
            {{ hasFilters ? t('tasks.noMatches') : t(`tasks.activeHints.${status}`) }}
          </p>
        </section>
      </div>

      <!-- Closed, collapsed -->
      <UCollapsible
        v-for="status in CLOSED"
        :key="status"
        v-model:open="closedOpen[status]"
        :disabled="!byStatus.get(status)?.length"
      >
        <UButton
          :icon="closedOpen[status] ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
          :label="`${enumLabel('taskStatus', status)} (${byStatus.get(status)?.length ?? 0})`"
          color="neutral"
          variant="ghost"
          class="font-semibold"
        />
        <template #content>
          <div class="grid md:grid-cols-2 xl:grid-cols-3 gap-2 pt-2">
            <TaskCard
              v-for="task in byStatus.get(status) ?? []"
              :key="task.id"
              :task="task"
              @edit="(task) => (modal = { task })"
              @delete="remove"
              @status="setStatus"
            />
          </div>
        </template>
      </UCollapsible>
    </div>

    <UModal
      :open="modal !== null"
      :title="modal?.task ? t('tasks.editTask') : t('tasks.newTask')"
      @update:open="(open: boolean) => !open && (modal = null)"
    >
      <template #body>
        <TaskForm
          :task="modal?.task"
          :defaults="{ personId }"
          @saved="onSaved"
          @cancel="modal = null"
        />
      </template>
    </UModal>
  </AppPage>
</template>
