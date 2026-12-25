<script setup lang="ts">
import { MAX_TREE_GENERATIONS, type KinGroup } from '#shared/constants/domain'
import { buildIndex, subgraph } from '#shared/utils/tree/graph'
import { kinGroups, kinPaths, parseKinGroups, selectKin } from '#shared/utils/tree/kin'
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

/** Photos and initials on the cards. Each view remembers its own: the full tree starts without them, to save room. */
const fullAvatars = useStoredFlag('tree-avatars')
const personAvatars = useStoredFlag('tree-avatars-person', true)
const avatars = computed({
  get: () => (full.value ? fullAvatars : personAvatars).value,
  set: (value) => {
    (full.value ? fullAvatars : personAvatars).value = value
  }
})

/** Kinds of relatives to pick out, kept in the URL so that going back to the tree finds them. */
const relatives = computed<KinGroup[]>({
  get: () => parseKinGroups(route.query.relatives),
  set: (groups) => {
    void navigateTo({ query: { ...route.query, relatives: groups.length ? groups.join(',') : undefined } }, { replace: true })
  }
})
const paths = computed(() => (focusId.value ? kinPaths(index.value, focusId.value) : []))
const relations = computed(() => kinGroups(paths.value))
const relativeCounts = computed(() => {
  const counts = new Map<KinGroup, number>()
  for (const group of [...relations.value.values()].flat()) counts.set(group, (counts.get(group) ?? 0) + 1)
  return counts
})
const kin = computed(() => (focusId.value && relatives.value.length ? selectKin(index.value, focusId.value, paths.value, relatives.value) : null))
/** With everyone on show the relatives stand out; otherwise the tree is only them and whoever links them. */
const kinIndex = computed(() => (kin.value && !full.value ? buildIndex(subgraph(index.value, kin.value.people)) : index.value))

function refocus(personId: string) {
  if (personId === focusId.value) return
  void navigateTo({ query: { ...route.query, person: personId } }, { replace: true })
}

const pickerValue = computed({
  get: () => focusId.value,
  set: (value: string | null | undefined) => value && refocus(value)
})

const focusPerson = computed(() => (focusId.value ? index.value.persons.get(focusId.value) : null))
const focusName = computed(() => focusPerson.value?.givenNames || t('tree.interactivePage.unnamed'))
useHead({
  title: () => t('common.pageTitle', {
    title: full.value
      ? t('tree.fullPage.title')
      : focusPerson.value
        ? t('tree.interactivePage.titleOf', { name: focusName.value })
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
            v-model="avatars"
            :label="t('tree.avatars')"
            class="shrink-0"
          />
          <div class="w-56 min-w-28">
            <PersonPicker
              v-model="pickerValue"
              :placeholder="t('tree.interactivePage.centerOn')"
            />
          </div>
          <TreeKinFilter
            v-if="focusPerson"
            v-model="relatives"
            :counts="relativeCounts"
            :total="kin?.chosen.size ?? 0"
            :compact="!full && !kin"
            :hint="full ? t('tree.kin.hintHighlight') : t('tree.kin.hintShow', { name: focusName })"
          />
          <template v-if="!full && !kin">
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
              :aria-label="t('share.action')"
              :title="t('share.action')"
              :disabled="!focusPerson"
              class="shrink-0"
              :ui="{ label: 'hidden min-[100rem]:inline' }"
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
        v-else-if="focusId && (full || kin)"
        :key="full ? 'full' : 'kin'"
        :index="kinIndex"
        :focus-id="focusId"
        :label="t(full ? 'tree.fullPage.canvasLabel' : 'tree.interactivePage.canvasLabel')"
        :relations="relations"
        :kin="kin"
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
        :avatars="avatars"
        @select="refocus"
        @open="(personId) => navigateTo(`/people/${personId}`)"
      />
      <p
        v-if="kin && !kin.chosen.size"
        role="status"
        class="absolute top-3 inset-x-3 mx-auto w-fit rounded-md bg-default/90 ring-1 ring-default px-3 py-2 text-sm text-muted"
      >
        {{ t('tree.kin.none', { name: focusName }) }}
      </p>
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
