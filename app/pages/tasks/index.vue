<script setup lang="ts">
import { foldText } from '#shared/utils/names'

const api = useApi()
const notify = useNotify()
const { tasks, pending, refresh } = useTasks()
const { t } = useI18n()

const search = ref('')
const personId = ref<string | null>(null)
const hasFilters = computed(() => !!search.value || !!personId.value)

const filtered = computed(() => {
  const q = foldText(search.value)
  return tasks.value.filter(task =>
    (!personId.value || task.personId === personId.value)
    && (!q || foldText([task.title, task.details, task.result, task.personName, task.repositoryName, task.sourceTitle].filter(Boolean).join(' ')).includes(q))
  )
})

const list = useTemplateRef('list')

/* ------------------------------ suggested tasks ---------------------------- */

/**
 * First steps of a research plan, offered while there are no tasks. The Spanish ones point to
 * Spanish records (Registro Civil, Catastro de Ensenada).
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
        @click="list?.start(null)"
      />
    </template>

    <div
      v-if="pending && !tasks.length"
      class="space-y-2"
    >
      <USkeleton
        v-for="i in 4"
        :key="i"
        class="h-14"
      />
    </div>

    <AppEmpty
      v-else-if="!tasks.length"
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
              @click="list?.start(null)"
            />
          </div>
        </div>
      </template>
    </AppEmpty>

    <div
      v-else
      class="flex flex-col md:flex-row gap-2"
    >
      <UInput
        v-model="search"
        icon="i-lucide-search"
        :placeholder="t('tasks.searchPlaceholder')"
        class="flex-1"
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
        @click="search = ''; personId = null"
      />
    </div>

    <TaskList
      ref="list"
      :tasks="filtered"
      :person-id="personId"
      :empty="!tasks.length ? undefined : hasFilters ? t('tasks.noMatches') : t('tasks.noneOpen')"
    />
  </AppPage>
</template>
