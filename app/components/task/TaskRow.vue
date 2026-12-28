<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import type { TaskStatus } from '#shared/constants/domain'
import type { ResearchTask } from '#shared/types/api'
import { lifeSpan } from '#shared/utils/format'

/** One task in a list: the checkbox closes or reopens it, the title opens it, the menu has the rest. */
const props = defineProps<{
  task: ResearchTask
  /** Leaves out the person, on that person's own page. */
  hidePerson?: boolean
}>()
const emit = defineEmits<{ edit: [], delete: [], status: [TaskStatus] }>()

const { t } = useI18n()
const { byId } = usePersons()
const person = computed(() => (props.task.personId ? byId.value.get(props.task.personId) : undefined))
const open = computed(() => isTaskOpen(props.task))
const overdue = computed(() => isTaskOverdue(props.task))
const discarded = computed(() => props.task.status === 'cancelled')
const important = computed(() => open.value && props.task.priority === 'high')
const showPerson = computed(() => !props.hidePerson && !!props.task.personId)

const menu = computed<DropdownMenuItem[][]>(() => [
  open.value
    ? [
        props.task.status === 'waiting'
          ? { label: t('tasks.row.backToTodo'), icon: 'i-lucide-undo-2', onSelect: () => emit('status', 'todo') }
          : { label: t('tasks.row.waiting'), icon: 'i-lucide-hourglass', onSelect: () => emit('status', 'waiting') },
        { label: t('tasks.row.discard'), icon: 'i-lucide-circle-x', onSelect: () => emit('status', 'cancelled') }
      ]
    : [{ label: t('tasks.row.reopen'), icon: 'i-lucide-undo-2', onSelect: () => emit('status', 'todo') }],
  [
    { label: t('common.edit'), icon: 'i-lucide-pencil', onSelect: () => emit('edit') },
    { label: t('common.delete'), icon: 'i-lucide-trash-2', color: 'error', onSelect: () => emit('delete') }
  ]
])
</script>

<template>
  <li class="flex items-start gap-3 py-2.5">
    <UCheckbox
      :model-value="!open"
      :icon="discarded ? 'i-lucide-x' : undefined"
      :color="open ? 'primary' : 'neutral'"
      :aria-label="open ? t('tasks.row.markDone', { title: props.task.title }) : t('tasks.row.markTodo', { title: props.task.title })"
      class="mt-0.5"
      @update:model-value="emit('status', open ? 'done' : 'todo')"
    />
    <div class="min-w-0 flex-1 space-y-1">
      <button
        type="button"
        class="group block w-full text-left"
        @click="emit('edit')"
      >
        <span
          class="block font-medium leading-snug group-hover:text-primary"
          :class="open ? 'text-highlighted' : 'text-muted line-through decoration-1'"
        >{{ props.task.title }}</span>
        <span
          v-if="props.task.details"
          class="block text-xs text-muted line-clamp-2 mt-0.5"
        >{{ props.task.details }}</span>
      </button>

      <div
        v-if="important || discarded || showPerson || props.task.dueDate || props.task.repositoryName || props.task.sourceTitle"
        class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted"
      >
        <UBadge
          v-if="important"
          :label="t('tasks.important')"
          color="primary"
          variant="subtle"
          size="sm"
        />
        <UBadge
          v-if="discarded"
          :label="t('tasks.row.discarded')"
          color="neutral"
          variant="outline"
          size="sm"
        />
        <span
          v-if="props.task.dueDate"
          class="inline-flex items-center gap-1 tabular-nums"
          :class="overdue ? 'text-error font-medium' : ''"
        >
          <UIcon
            :name="overdue ? 'i-lucide-alarm-clock' : 'i-lucide-calendar'"
            class="size-3.5"
          />{{ overdue ? t('tasks.row.overdueOn', { date: formatDueDate(props.task.dueDate) }) : formatDueDate(props.task.dueDate) }}
        </span>
        <NuxtLink
          v-if="showPerson"
          :to="`/people/${props.task.personId}`"
          class="inline-flex items-center gap-1 hover:text-primary"
        >
          <UIcon
            name="i-lucide-user"
            class="size-3.5"
          />{{ props.task.personName }}
          <span
            v-if="person && lifeSpan(person)"
            class="font-mono"
          >{{ lifeSpan(person) }}</span>
        </NuxtLink>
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
      </div>

      <p
        v-if="props.task.result"
        class="pl-2 text-xs text-toned whitespace-pre-line border-l-2 border-success/40"
      >
        {{ props.task.result }}
      </p>
    </div>
    <UDropdownMenu
      :items="menu"
      :content="{ align: 'end' }"
    >
      <UButton
        icon="i-lucide-ellipsis"
        color="neutral"
        variant="ghost"
        size="xs"
        class="shrink-0"
        :aria-label="t('common.moreActions')"
      />
    </UDropdownMenu>
  </li>
</template>
