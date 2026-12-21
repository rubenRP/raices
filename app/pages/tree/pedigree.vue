<script setup lang="ts">
import { buildIndex } from '#shared/utils/tree/graph'
import { layoutPedigree, type PedigreeSlot } from '#shared/utils/tree/pedigree'
import { ancestorLabel, resolveFocus } from '#shared/utils/tree/view'

const route = useRoute()
const { t } = useI18n()
const { graph, pending } = useGraph()
const { settings } = useAppSettings()

const index = computed(() => buildIndex(graph.value))
const focusId = computed(() => resolveFocus(index.value, route.query.person, settings.value.homePersonId))

const GENERATION_ITEMS = [3, 4, 5, 6].map(n => ({ label: t('tree.generationsCount', { n }), value: n }))
const generations = ref(4)

// Wide and tall enough for a long name on two lines (given names over surnames) plus birth and death.
const NODE_WIDTH = 240
const NODE_HEIGHT = 72

const layout = computed(() => focusId.value
  ? layoutPedigree(index.value, focusId.value, { generations: generations.value, nodeWidth: NODE_WIDTH, nodeHeight: NODE_HEIGHT })
  : null)
const W = computed(() => layout.value?.nodeWidth ?? NODE_WIDTH)
const H = computed(() => layout.value?.nodeHeight ?? NODE_HEIGHT)

const slots = computed(() => (layout.value?.slots ?? []).map(slot => ({
  ...slot,
  person: slot.personId ? index.value.persons.get(slot.personId) ?? null : null,
  child: slot.childPersonId ? index.value.persons.get(slot.childPersonId) ?? null : null
})))

function relation(slot: PedigreeSlot) {
  const sex = slot.personId ? index.value.persons.get(slot.personId)?.sex ?? 'unknown' : 'unknown'
  return slot.number === 1 ? t('tree.focusPerson') : ancestorLabel(slot.number, sex)
}

function refocus(personId: string) {
  void navigateTo({ query: { ...route.query, person: personId } }, { replace: true })
}

const pickerValue = computed({
  get: () => focusId.value,
  set: (value: string | null | undefined) => value && refocus(value)
})

const canvas = ref<{ fit: (box: { x: number, y: number, width: number, height: number }, o?: { maxK?: number, animate?: boolean, padding?: number }) => void, zoomBy: (f: number) => void } | null>(null)

function fitAll(animate = true) {
  const b = layout.value?.bounds
  if (!b || !canvas.value) return
  canvas.value.fit({ x: b.minX, y: b.minY, width: b.width, height: b.height }, { maxK: 1, animate, padding: 24 })
}

let placed = false
watch([layout, canvas], async ([l, c]) => {
  if (!l || !c) return
  await nextTick()
  fitAll(placed)
  placed = true
}, { immediate: true })

/** The whole chart on the printed sheet, whatever part of it the screen shows. */
const printBox = computed(() => {
  const b = layout.value?.bounds
  return b && b.width > 0 ? { x: b.minX, y: b.minY, width: b.width, height: b.height } : null
})

// A pedigree grows sideways: print it on a landscape sheet. Set only while this page is open.
useHead({ style: [{ key: 'pedigree-print-page', textContent: '@page { size: landscape; margin: 10mm; }' }] })

function print() {
  window.print()
}
</script>

<template>
  <AppPage
    id="pedigree"
    :title="t('tree.pedigree')"
    bleed
  >
    <template #toolbar>
      <UDashboardToolbar class="print:hidden">
        <template #left>
          <TreeViewTabs />
        </template>
        <template #right>
          <div class="w-56 shrink-0">
            <PersonPicker
              v-model="pickerValue"
              :placeholder="t('tree.pedigreePage.pickerPlaceholder')"
            />
          </div>
          <USelect
            v-model="generations"
            :items="GENERATION_ITEMS"
            class="w-40 shrink-0"
            :aria-label="t('tree.generations')"
          />
          <UButton
            icon="i-lucide-printer"
            color="neutral"
            variant="outline"
            :label="t('tree.pedigreePage.print')"
            class="shrink-0"
            @click="print"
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
          :label="t('tree.pedigreePage.canvasLabel')"
          :print-box="printBox"
        >
          <path
            v-for="link in layout?.links ?? []"
            :key="link.key"
            :d="link.d"
            class="pedigree-link"
            :class="{ 'is-empty': link.empty }"
          />
          <g
            v-for="slot in slots"
            :key="slot.number"
            :transform="`translate(${slot.x - W / 2}, ${slot.y - H / 2})`"
          >
            <TreePersonCard
              v-if="slot.person"
              :person="slot.person"
              :width="W"
              :height="H"
              variant="wide"
              :focus="slot.number === 1"
              :repeated="slot.repeated"
              :relation="relation(slot)"
              @select="refocus(slot.person.id)"
              @open="navigateTo(`/people/${slot.person.id}`)"
            />
            <g
              v-else-if="slot.child"
              class="pedigree-empty"
              role="link"
              tabindex="0"
              :aria-label="t(slot.role === 'father' ? 'tree.pedigreePage.addFatherTo' : 'tree.pedigreePage.addMotherTo', { name: slot.child.givenNames })"
              @click="navigateTo(`/people/${slot.child.id}`)"
              @keydown.enter.prevent="navigateTo(`/people/${slot.child.id}`)"
            >
              <title>{{ t('tree.pedigreePage.openToAdd', { name: slot.child.givenNames }) }}</title>
              <rect
                :width="W"
                :height="H"
                rx="8"
              />
              <text
                :x="16"
                :y="H / 2"
                dominant-baseline="central"
                font-size="12.5"
              >
                {{ t(slot.role === 'father' ? 'tree.pedigreePage.addFather' : 'tree.pedigreePage.addMother') }}
              </text>
            </g>
          </g>
        </TreeZoomCanvas>

        <div class="absolute right-3 bottom-3 flex flex-col gap-1 print:hidden">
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
            icon="i-lucide-maximize"
            color="neutral"
            variant="outline"
            class="bg-default"
            :aria-label="t('common.fitToScreen')"
            @click="fitAll()"
          />
        </div>
      </template>
    </div>
  </AppPage>
</template>

<style scoped>
.pedigree-link {
  fill: none;
  stroke: var(--tree-line);
  stroke-width: 1.5;
}

.pedigree-link.is-empty {
  stroke-dasharray: 4 4;
  opacity: 0.7;
}

.pedigree-empty {
  cursor: pointer;
  outline: none;
}

.pedigree-empty rect {
  fill: transparent;
  stroke: var(--ui-border-accented);
  stroke-dasharray: 5 4;
  transition: stroke 150ms, fill 150ms;
}

.pedigree-empty text {
  fill: var(--ui-text-dimmed);
}

.pedigree-empty:hover rect,
.pedigree-empty:focus-visible rect {
  stroke: var(--ui-primary);
  fill: var(--ui-bg-elevated);
}

.pedigree-empty:hover text,
.pedigree-empty:focus-visible text {
  fill: var(--ui-primary);
}

/* On paper an unknown ancestor is a blank box to fill in, not a button. */
@media print {
  .pedigree-empty text {
    display: none;
  }
}
</style>
