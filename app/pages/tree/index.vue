<script setup lang="ts">
import { buildIndex } from '#shared/utils/tree/graph'
import { layoutHourglass, type HourglassNode } from '#shared/utils/tree/hourglass'
import { enumLabel } from '#shared/utils/labels'
import { ancestorLabel, descendantLabel, resolveFocus } from '#shared/utils/tree/view'

const route = useRoute()
const { t } = useI18n()
const { graph, pending } = useGraph()
const { settings } = useAppSettings()

const index = computed(() => buildIndex(graph.value))
const focusId = computed(() => resolveFocus(index.value, route.query.person, settings.value.homePersonId))

const GENERATION_ITEMS = [1, 2, 3, 4, 5, 6].map(n => ({ label: String(n), value: n }))
const up = ref(3)
const down = ref(2)

const layout = computed(() => focusId.value
  ? layoutHourglass(index.value, focusId.value, { up: up.value, down: down.value })
  : null)

/** Stable keys per person, so a person glides to their new place when the focus changes. */
const nodes = computed(() => {
  const seen = new Map<string, number>()
  return (layout.value?.nodes ?? []).map((node) => {
    const k = seen.get(node.personId) ?? 0
    seen.set(node.personId, k + 1)
    return { ...node, animKey: `${node.personId}#${k}`, person: index.value.persons.get(node.personId)! }
  }).filter(n => n.person)
})

const W = computed(() => layout.value?.nodeWidth ?? 176)
const H = computed(() => layout.value?.nodeHeight ?? 64)

function relation(node: HourglassNode): string {
  const sex = index.value.persons.get(node.personId)?.sex ?? 'unknown'
  if (node.role === 'ancestor' && node.ahnentafel) return ancestorLabel(node.ahnentafel, sex)
  if (node.role === 'descendant') return descendantLabel(node.generation, sex)
  if (node.role === 'partner') return t('tree.partner')
  return t('tree.focusPerson')
}

function refocus(personId: string) {
  if (personId === focusId.value) return
  void navigateTo({ query: { ...route.query, person: personId } }, { replace: true })
}

function open(personId: string) {
  void navigateTo(`/people/${personId}`)
}

const pickerValue = computed({
  get: () => focusId.value,
  set: (value: string | null | undefined) => value && refocus(value)
})

const canvas = ref<{ centerOn: (x: number, y: number, k?: number, animate?: boolean) => void, fit: (box: { x: number, y: number, width: number, height: number }, o?: { maxK?: number, animate?: boolean }) => void, zoomBy: (f: number) => void } | null>(null)
const focusNode = computed(() => layout.value?.nodes.find(n => n.role === 'focus') ?? null)
let placed = false

function center(animate = true) {
  const focus = focusNode.value
  if (!focus || !canvas.value) return
  canvas.value.centerOn(focus.x, focus.y, undefined, animate)
}

function showAll() {
  const b = layout.value?.bounds
  if (!b || !canvas.value) return
  canvas.value.fit({ x: b.minX, y: b.minY, width: b.width, height: b.height }, { maxK: 1 })
}

watch([focusNode, canvas], async ([focus, c]) => {
  if (!focus || !c) return
  await nextTick()
  if (!placed) {
    placed = true
    c.centerOn(focus.x, focus.y, 0.85, false)
    return
  }
  c.centerOn(focus.x, focus.y)
}, { immediate: true })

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
      <template v-else>
        <TreeZoomCanvas
          ref="canvas"
          class="absolute inset-0"
          :label="t('tree.interactivePage.canvasLabel')"
        >
          <g
            :key="`links-${focusId}-${up}-${down}`"
            class="tree-links"
          >
            <path
              v-for="link in layout?.links ?? []"
              :key="link.key"
              :d="link.d"
              :class="`tree-link tree-link-${link.kind}`"
            />
          </g>
          <g
            v-for="node in nodes"
            :key="node.animKey"
            class="tree-node"
            :style="{ transform: `translate(${node.x - W / 2}px, ${node.y - H / 2}px)` }"
          >
            <TreePersonCard
              :person="node.person"
              :width="W"
              :height="H"
              :focus="node.role === 'focus'"
              :repeated="node.repeated"
              :relation="relation(node)"
              @select="refocus(node.personId)"
              @open="open(node.personId)"
            />
          </g>
        </TreeZoomCanvas>

        <div class="absolute right-3 bottom-3 flex flex-col gap-1">
          <UButton
            icon="i-lucide-plus"
            color="neutral"
            variant="outline"
            class="bg-default"
            :aria-label="t('common.zoomIn')"
            @click="canvas?.zoomBy(1.25)"
          />
          <UButton
            icon="i-lucide-minus"
            color="neutral"
            variant="outline"
            class="bg-default"
            :aria-label="t('common.zoomOut')"
            @click="canvas?.zoomBy(0.8)"
          />
          <UButton
            icon="i-lucide-locate-fixed"
            color="neutral"
            variant="outline"
            class="bg-default"
            :aria-label="t('tree.interactivePage.centerFocus')"
            @click="center()"
          />
          <UButton
            icon="i-lucide-maximize"
            color="neutral"
            variant="outline"
            class="bg-default"
            :aria-label="t('tree.interactivePage.showAll')"
            @click="showAll"
          />
        </div>

        <div class="absolute left-3 bottom-3 rounded-md bg-default/90 ring-1 ring-default px-3 py-2 text-xs text-muted flex flex-wrap items-center gap-x-3 gap-y-1 max-w-[calc(100%-5rem)]">
          <span class="inline-flex items-center gap-1.5"><span class="legend-swatch bg-[var(--tree-male)]" />{{ enumLabel('sex', 'male') }}</span>
          <span class="inline-flex items-center gap-1.5"><span class="legend-swatch bg-[var(--tree-female)]" />{{ enumLabel('sex', 'female') }}</span>
          <span class="inline-flex items-center gap-1.5"><span class="legend-swatch bg-[var(--tree-unknown)]" />{{ t('tree.unspecifiedSex') }}</span>
          <span class="inline-flex items-center gap-1.5"><span aria-hidden="true">↻</span>{{ t('tree.repeated') }}</span>
          <span
            v-if="nodes.some(node => node.personId === settings.homePersonId)"
            class="inline-flex items-center gap-1.5"
          ><img
            src="/seal.svg"
            alt=""
            class="size-4"
          >{{ t('people.detail.homePerson') }}</span>
          <span class="hidden sm:inline">{{ t('tree.interactivePage.hint') }}</span>
        </div>
      </template>
    </div>
  </AppPage>
</template>

<style scoped>
.tree-node {
  transition: transform 450ms cubic-bezier(0.65, 0, 0.35, 1);
}

.tree-links {
  animation: tree-fade 450ms ease-out both;
}

.tree-link {
  fill: none;
  stroke: var(--tree-line);
  stroke-width: 1.5;
}

.tree-link-union {
  stroke-width: 2;
}

.legend-swatch {
  display: inline-block;
  width: 0.75rem;
  height: 0.75rem;
  border-radius: 0.2rem;
}

@keyframes tree-fade {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tree-node {
    transition: none;
  }

  .tree-links {
    animation: none;
  }
}
</style>
