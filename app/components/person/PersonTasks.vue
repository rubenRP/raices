<script setup lang="ts">
import { TASK_STATUS_LABELS, type TaskStatus } from '#shared/constants/domain'
import type { ResearchTask } from '#shared/types/api'

/** Research to-dos about this person ("pedir la partida de bautismo a Astorga"), with quick add. */
const props = defineProps<{ personId: string, tasks: ResearchTask[] }>()
const emit = defineEmits<{ changed: [] }>()

const api = useApi()
const notify = useNotify()
const title = ref('')
const adding = ref(false)
const showDone = ref(false)

const STATUS_COLORS: Record<TaskStatus, 'neutral' | 'info' | 'warning' | 'success'> = {
  todo: 'neutral',
  in_progress: 'info',
  waiting: 'warning',
  done: 'success',
  cancelled: 'neutral'
}

const open = computed(() => props.tasks.filter(t => t.status !== 'done' && t.status !== 'cancelled'))
const closed = computed(() => props.tasks.filter(t => t.status === 'done' || t.status === 'cancelled'))
const visible = computed(() => (showDone.value ? [...open.value, ...closed.value] : open.value))

async function add() {
  if (!title.value.trim()) return
  adding.value = true
  try {
    await api('/api/tasks', { method: 'POST', body: { title: title.value, personId: props.personId } })
    title.value = ''
    emit('changed')
  } catch (error) {
    notify.error(error)
  } finally {
    adding.value = false
  }
}

async function toggle(task: ResearchTask) {
  try {
    await api(`/api/tasks/${task.id}`, { method: 'PATCH', body: { status: task.status === 'done' ? 'todo' : 'done' } })
    emit('changed')
  } catch (error) {
    notify.error(error)
  }
}
</script>

<template>
  <div class="space-y-3">
    <ul
      v-if="visible.length"
      class="space-y-1.5"
    >
      <li
        v-for="task in visible"
        :key="task.id"
        class="flex items-start gap-2"
      >
        <UCheckbox
          :model-value="task.status === 'done'"
          :aria-label="task.status === 'done' ? 'Marcar como pendiente' : 'Marcar como hecha'"
          class="mt-0.5"
          @update:model-value="toggle(task)"
        />
        <div class="min-w-0 flex-1">
          <p
            class="text-sm"
            :class="task.status === 'done' || task.status === 'cancelled' ? 'line-through text-dimmed' : 'text-default'"
          >
            {{ task.title }}
          </p>
          <div class="flex flex-wrap items-center gap-1.5">
            <UBadge
              v-if="task.status !== 'todo' && task.status !== 'done'"
              size="sm"
              variant="subtle"
              :color="STATUS_COLORS[task.status]"
              :label="TASK_STATUS_LABELS[task.status]"
            />
            <span
              v-if="task.repositoryName"
              class="text-xs text-muted"
            >{{ task.repositoryName }}</span>
            <span
              v-if="task.dueDate"
              class="text-xs text-muted tabular-nums"
            >antes del {{ task.dueDate.split('-').reverse().join('/') }}</span>
          </div>
        </div>
      </li>
    </ul>
    <p
      v-else-if="!props.tasks.length"
      class="text-sm text-dimmed"
    >
      Sin tareas pendientes.
    </p>
    <UButton
      v-if="closed.length"
      size="xs"
      color="neutral"
      variant="link"
      class="px-0"
      :label="showDone ? 'Ocultar las hechas' : `Ver las hechas (${closed.length})`"
      @click="showDone = !showDone"
    />
    <form
      class="flex gap-2"
      @submit.prevent="add"
    >
      <UInput
        v-model="title"
        placeholder="Nueva tarea: pedir partida de…"
        size="sm"
        class="flex-1"
      />
      <UButton
        type="submit"
        size="sm"
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        :loading="adding"
        :disabled="!title.trim()"
        aria-label="Añadir tarea"
      />
    </form>
    <NuxtLink
      to="/tareas"
      class="block text-xs text-muted hover:text-primary"
    >
      Todas las tareas de investigación →
    </NuxtLink>
  </div>
</template>
