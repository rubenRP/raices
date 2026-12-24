<script setup lang="ts">
import { MAX_TREE_GENERATIONS } from '#shared/constants/domain'
import { buildIndex } from '#shared/utils/tree/graph'
import { resolveFocus } from '#shared/utils/tree/view'

const route = useRoute()
const { t } = useI18n()
const { graph, pending } = useGraph()
const { settings } = useAppSettings()

const index = computed(() => buildIndex(graph.value))
const focusId = computed(() => resolveFocus(index.value, route.query.person, settings.value.homePersonId))

const GENERATION_ITEMS = Array.from({ length: MAX_TREE_GENERATIONS }, (_, i) => ({ label: String(i + 1), value: i + 1 }))
const up = ref(3)
const down = ref(2)
const sharing = ref(false)

/** Everyone in the tree, instead of the relatives of one person. */
const full = useStoredFlag('tree-full')

/** Photos and initials in the full tree, left out by default to save room. */
const avatars = useStoredFlag('tree-avatars')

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
    title: full.value
      ? t('tree.fullPage.title')
      : focusPerson.value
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
          <USwitch
            v-model="full"
            :label="t('tree.fullPage.title')"
            class="shrink-0"
          />
          <USwitch
            v-if="full"
            v-model="avatars"
            :label="t('tree.fullPage.avatars')"
            class="shrink-0"
          />
          <div class="w-56 shrink-0">
            <PersonPicker
              v-model="pickerValue"
              :placeholder="t('tree.interactivePage.centerOn')"
            />
          </div>
          <template v-if="!full">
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
            <UButton
              icon="i-lucide-share-2"
              color="neutral"
              variant="outline"
              :label="t('share.action')"
              :disabled="!focusPerson"
              class="shrink-0"
              @click="sharing = true"
            />
          </template>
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
      <TreeFull
        v-else-if="focusId && full"
        :index="index"
        :focus-id="focusId"
        :avatars="avatars"
        @select="refocus"
        @open="(personId) => navigateTo(`/people/${personId}`)"
      />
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

    <ShareModal
      v-if="focusPerson"
      v-model:open="sharing"
      kind="tree"
      :person="focusPerson"
      :up="up"
      :down="down"
    />
  </AppPage>
</template>
