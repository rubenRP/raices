<script setup lang="ts">
import { buildIndex } from '#shared/utils/tree/graph'
import { resolveFocus } from '#shared/utils/tree/view'

const route = useRoute()
const { t } = useI18n()
const { graph, pending } = useGraph()
const { settings } = useAppSettings()

const index = computed(() => buildIndex(graph.value))
const focusId = computed(() => resolveFocus(index.value, route.query.person, settings.value.homePersonId))

const GENERATION_ITEMS = [1, 2, 3, 4, 5, 6].map(n => ({ label: String(n), value: n }))
const up = ref(3)
const down = ref(2)

function refocus(personId: string) {
  if (personId === focusId.value) return
  void navigateTo({ query: { ...route.query, person: personId } }, { replace: true })
}

const pickerValue = computed({
  get: () => focusId.value,
  set: (value: string | null | undefined) => value && refocus(value)
})

const focusPerson = computed(() => (focusId.value ? index.value.persons.get(focusId.value) : null))
useHead({
  title: () => t('common.pageTitle', {
    title: focusPerson.value
      ? t('tree.interactivePage.titleOf', { name: focusPerson.value.givenNames || t('tree.interactivePage.unnamed') })
      : t('nav.tree')
  })
})
</script>

<template>
  <AppPage
    id="tree"
    :title="t('nav.tree')"
    bleed
  >
    <template #toolbar>
      <UDashboardToolbar>
        <template #left>
          <TreeViewTabs />
        </template>
        <template #right>
          <div class="w-56 shrink-0">
            <PersonPicker
              v-model="pickerValue"
              :placeholder="t('tree.interactivePage.centerOn')"
            />
          </div>
          <USelect
            v-model="up"
            :items="GENERATION_ITEMS"
            icon="i-lucide-arrow-up"
            class="w-20 shrink-0"
            :aria-label="t('tree.interactivePage.ancestorGenerations')"
          />
          <USelect
            v-model="down"
            :items="GENERATION_ITEMS"
            icon="i-lucide-arrow-down"
            class="w-20 shrink-0"
            :aria-label="t('tree.interactivePage.descendantGenerations')"
          />
        </template>
      </UDashboardToolbar>
    </template>

    <div class="relative flex-1 min-h-[28rem] overflow-hidden bg-muted/40">
      <div
        v-if="pending && !graph.persons.length"
        class="absolute inset-0 grid place-items-center"
      >
        <UIcon
          name="i-lucide-loader-circle"
          class="size-8 animate-spin text-primary"
        />
      </div>
      <TreeEmpty v-else-if="!graph.persons.length" />
      <TreeHourglass
        v-else-if="focusId"
        :index="index"
        :focus-id="focusId"
        :up="up"
        :down="down"
        @select="refocus"
        @open="(personId) => navigateTo(`/people/${personId}`)"
      />
    </div>
  </AppPage>
</template>
