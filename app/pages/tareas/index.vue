<script setup lang="ts">
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  type TaskPriority,
  type TaskStatus
} from '#shared/constants/domain'
import type { ResearchTask } from '#shared/types/api'
import { foldText } from '#shared/utils/names'

const api = useApi()
const notify = useNotify()
const confirm = useConfirm()
const { tasks, pending, refresh } = useTasks()

const search = ref('')
const priority = ref<TaskPriority | 'all'>('all')
const personId = ref<string | null>(null)
const priorityItems = [
  { value: 'all', label: 'Cualquier prioridad' },
  ...TASK_PRIORITIES.map(p => ({ value: p, label: TASK_PRIORITY_LABELS[p] }))
]
const hasFilters = computed(() => !!search.value || priority.value !== 'all' || !!personId.value)

const filtered = computed(() => {
  const q = foldText(search.value)
  return tasks.value.filter(t =>
    (priority.value === 'all' || t.priority === priority.value)
    && (!personId.value || t.personId === personId.value)
    && (!q || foldText([t.title, t.details, t.result, t.personName, t.repositoryName, t.sourceTitle].filter(Boolean).join(' ')).includes(q))
  )
})

const ACTIVE: TaskStatus[] = ['todo', 'in_progress', 'waiting']
const CLOSED: TaskStatus[] = ['done', 'cancelled']
const ACTIVE_HINTS: Record<string, string> = {
  todo: 'Nada en marcha.',
  in_progress: 'Nada en curso.',
  waiting: 'No esperas respuesta de nadie.'
}
const byStatus = computed(() => {
  const map = new Map<TaskStatus, ResearchTask[]>()
  for (const t of filtered.value) map.set(t.status, [...(map.get(t.status) ?? []), t])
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
    notify.success(`Marcada como «${TASK_STATUS_LABELS[status].toLowerCase()}»`)
  } catch (error) {
    notify.error(error)
  }
}

async function remove(task: ResearchTask) {
  const ok = await confirm({ title: '¿Eliminar esta tarea?', description: task.title })
  if (!ok) return
  try {
    await api(`/api/tasks/${task.id}`, { method: 'DELETE' })
    await Promise.all([refresh(), refreshNuxtData('stats')])
    notify.success('Tarea eliminada')
  } catch (error) {
    notify.error(error, 'No se ha podido eliminar')
  }
}

async function onSaved() {
  modal.value = null
  await refresh()
  notify.success('Tarea guardada')
}

/* ------------------------------ suggested tasks ---------------------------- */

/** First steps of the research plan for the San Andrés de las Puentes branch. */
const SUGGESTED = [
  {
    title: 'Pedir certificados literales de nacimiento de los bisabuelos al Registro Civil',
    details: 'Sede electrónica del Ministerio de Justicia. Las actas de finales del XIX suelen indicar también los abuelos paternos y maternos.',
    priority: 'high'
  },
  {
    title: 'Llamar al Archivo Diocesano de Astorga (987 61 58 20)',
    details: 'Confirmar horario, cita previa, tarifas y si hacen búsquedas por encargo en los libros de San Andrés de las Puentes (bautismos desde 1730, matrimonios desde 1715).',
    priority: 'normal'
  },
  {
    title: 'Consultar el Catastro de Ensenada (1752) de San Andrés de las Puentes en PARES',
    details: 'Respuestas generales en PARES; los memoriales por familia, en el Archivo Histórico Provincial de León.',
    priority: 'normal'
  }
] as const
const seeding = ref(false)

async function addSuggested() {
  seeding.value = true
  try {
    for (const task of SUGGESTED) await api('/api/tasks', { method: 'POST', body: task })
    await Promise.all([refresh(), refreshNuxtData('stats')])
    notify.success('Tareas añadidas')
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
    title="Tareas de investigación"
  >
    <template #actions>
      <UButton
        icon="i-lucide-plus"
        label="Nueva tarea"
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
      title="No tienes tareas pendientes"
      description="Apunta aquí lo que tienes que pedir, consultar o comprobar. Para empezar con la rama de San Andrés de las Puentes:"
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
              label="Añadir estas tareas"
              :loading="seeding"
              @click="addSuggested"
            />
            <UButton
              icon="i-lucide-plus"
              label="Crear otra"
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
          placeholder="Busca en las tareas…"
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
            placeholder="Cualquier persona"
          />
        </div>
        <UButton
          v-if="hasFilters"
          icon="i-lucide-x"
          label="Quitar filtros"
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
        :title="overdueCount === 1 ? 'Tienes una tarea vencida' : `Tienes ${overdueCount} tareas vencidas`"
      />

      <!-- Active columns -->
      <div class="grid lg:grid-cols-3 gap-4 items-start">
        <section
          v-for="status in ACTIVE"
          :key="status"
          class="rounded-xl bg-muted/60 p-3 space-y-2"
        >
          <h2 class="flex items-center justify-between px-1 text-sm font-semibold text-toned font-sans">
            {{ TASK_STATUS_LABELS[status] }}
            <span class="text-xs font-normal text-muted tabular-nums">{{ byStatus.get(status)?.length ?? 0 }}</span>
          </h2>
          <TaskCard
            v-for="task in byStatus.get(status) ?? []"
            :key="task.id"
            :task="task"
            @edit="(t) => (modal = { task: t })"
            @delete="remove"
            @status="setStatus"
          />
          <p
            v-if="!byStatus.get(status)?.length"
            class="px-1 py-3 text-xs text-dimmed italic"
          >
            {{ hasFilters ? 'Ninguna coincide.' : ACTIVE_HINTS[status] }}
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
          :label="`${TASK_STATUS_LABELS[status]} (${byStatus.get(status)?.length ?? 0})`"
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
              @edit="(t) => (modal = { task: t })"
              @delete="remove"
              @status="setStatus"
            />
          </div>
        </template>
      </UCollapsible>
    </div>

    <UModal
      :open="modal !== null"
      :title="modal?.task ? 'Editar tarea' : 'Nueva tarea'"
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
