<script setup lang="ts">
import {
  TASK_STATUSES,
  type TaskPriority,
  type TaskStatus
} from '#shared/constants/domain'
import type { ResearchTask } from '#shared/types/api'
import { enumLabel } from '#shared/utils/labels'

/** Compact task card with a status menu. */
const props = defineProps<{ task: ResearchTask }>()
const emit = defineEmits<{ edit: [ResearchTask], delete: [ResearchTask], status: [ResearchTask, TaskStatus] }>()

const { t } = useI18n()
const { byId } = usePersons()
const person = computed(() => (props.task.personId ? byId.value.get(props.task.personId) : undefined))
const overdue = computed(() => isTaskOverdue(props.task))
const closed = computed(() => !isTaskOpen(props.task))

const PRIORITY_COLORS: Record<TaskPriority, 'error' | 'neutral'> = { high: 'error', normal: 'neutral', low: 'neutral' }
const STATUS_ICONS: Record<TaskStatus, string> = {
  todo: 'i-lucide-circle',
  in_progress: 'i-lucide-circle-dot',
  waiting: 'i-lucide-hourglass',
  done: 'i-lucide-circle-check',
  cancelled: 'i-lucide-circle-x'
}

const statusMenu = computed(() => [
  TASK_STATUSES.map(s => ({
    label: enumLabel('taskStatus', s),
    icon: STATUS_ICONS[s],
    type: 'checkbox' as const,
    checked: props.task.status === s,
    onSelect: () => {
      if (s !== props.task.status) emit('status', props.task, s)
    }
  })),
  [
    { label: t('common.edit'), icon: 'i-lucide-pencil', onSelect: () => emit('edit', props.task) },
    { label: t('common.delete'), icon: 'i-lucide-trash-2', color: 'error' as const, onSelect: () => emit('delete', props.task) }
  ]
])
</script>

<template>
  <div
    class="group rounded-lg border bg-elevated px-3 py-2.5 space-y-2 shadow-xs"
    :class="overdue ? 'border-error/50' : 'border-default'"
  >
    <div class="flex items-start gap-2">
      <UDropdownMenu :items="statusMenu">
        <UButton
          :icon="STATUS_ICONS[props.task.status]"
          color="neutral"
          variant="ghost"
          size="sm"
          class="-ml-1.5 -mt-0.5 shrink-0"
          :class="props.task.status === 'done' ? 'text-success' : props.task.status === 'in_progress' ? 'text-primary' : ''"
          :aria-label="t('tasks.card.status', { status: enumLabel('taskStatus', props.task.status) })"
        />
      </UDropdownMenu>
      <button
        type="button"
        class="min-w-0 flex-1 text-left"
        @click="emit('edit', props.task)"
      >
        <span
          class="block font-medium leading-snug"
          :class="closed ? 'text-muted line-through decoration-1' : 'text-highlighted'"
        >{{ props.task.title }}</span>
        <span
          v-if="props.task.details"
          class="block text-xs text-muted line-clamp-2 mt-0.5"
        >{{ props.task.details }}</span>
      </button>
      <UBadge
        v-if="props.task.priority !== 'normal'"
        :label="enumLabel('taskPriority', props.task.priority)"
        :color="PRIORITY_COLORS[props.task.priority]"
        :variant="props.task.priority === 'high' ? 'subtle' : 'outline'"
        size="sm"
        class="shrink-0"
      />
    </div>

    <div
      v-if="person || props.task.repositoryName || props.task.sourceTitle || props.task.dueDate"
      class="flex flex-wrap items-center gap-x-3 gap-y-1.5 pl-7 text-xs text-muted"
    >
      <PersonChip
        v-if="person"
        :person="person"
        size="sm"
      />
      <span
        v-else-if="props.task.personName"
        class="inline-flex items-center gap-1"
      >
        <UIcon
          name="i-lucide-user"
          class="size-3.5"
        />{{ props.task.personName }}
      </span>
      <span
        v-if="props.task.repositoryName"
        class="inline-flex items-center gap-1"
      >
        <UIcon
          name="i-lucide-landmark"
          class="size-3.5"
        />{{ props.task.repositoryName }}
      </span>
      <NuxtLink
        v-if="props.task.sourceId && props.task.sourceTitle"
        :to="`/sources/${props.task.sourceId}`"
        class="inline-flex items-center gap-1 hover:text-primary"
      >
        <UIcon
          name="i-lucide-book-open"
          class="size-3.5"
        />{{ props.task.sourceTitle }}
      </NuxtLink>
      <span
        v-if="props.task.dueDate"
        class="inline-flex items-center gap-1 tabular-nums"
        :class="overdue ? 'text-error font-medium' : ''"
      >
        <UIcon
          :name="overdue ? 'i-lucide-alarm-clock' : 'i-lucide-calendar'"
          class="size-3.5"
        />{{ overdue ? t('tasks.card.overdueOn', { date: formatDueDate(props.task.dueDate) }) : formatDueDate(props.task.dueDate) }}
      </span>
    </div>

    <p
      v-if="props.task.result"
      class="ml-7 pl-2 text-xs text-toned whitespace-pre-line border-l-2 border-success/40"
    >
      {{ props.task.result }}
    </p>
  </div>
</template>
