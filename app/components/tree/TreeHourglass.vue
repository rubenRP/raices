<script setup lang="ts">
import type { TreeIndex } from '#shared/utils/tree/graph'
import { layoutHourglass, type HourglassNode } from '#shared/utils/tree/hourglass'
import { ancestorLabel, cardWidth, descendantLabel } from '#shared/utils/tree/view'

/**
 * The interactive tree: one person with their ancestors above and their descendants below, on a
 * canvas to pan and zoom. It fills its parent, which has to be positioned.
 */
const props = withDefaults(defineProps<{
  index: TreeIndex
  focusId: string
  /** Generations above and below the focus person. */
  up: number
  down: number
  /** Shows the circle with the photo or the initials, on wider cards. */
  avatars?: boolean
  /** The cards lead to each person's page. */
  openable?: boolean
}>(), { avatars: true, openable: true })
const emit = defineEmits<{ select: [personId: string], open: [personId: string] }>()

const { t } = useI18n()
const homePersonId = useHomePersonId()

const layout = computed(() => layoutHourglass(props.index, props.focusId, { up: props.up, down: props.down, nodeWidth: cardWidth(props.avatars) }))
const W = computed(() => layout.value.nodeWidth)
const H = computed(() => layout.value.nodeHeight)

/** Stable keys per person, so a person glides to their new place when the focus changes. */
const nodes = computed(() => {
  const seen = new Map<string, number>()
  return layout.value.nodes.map((node) => {
    const k = seen.get(node.personId) ?? 0
    seen.set(node.personId, k + 1)
    return { ...node, animKey: `${node.personId}#${k}`, person: props.index.persons.get(node.personId)! }
  }).filter(n => n.person)
})

function relation(node: HourglassNode): string {
  const sex = props.index.persons.get(node.personId)?.sex ?? 'unknown'
  if (node.role === 'ancestor' && node.ahnentafel) return ancestorLabel(node.ahnentafel, sex)
  if (node.role === 'descendant') return descendantLabel(node.generation, sex)
  if (node.role === 'partner') return t('tree.partner')
  return t('tree.focusPerson')
}

const canvas = ref<{ centerOn: (x: number, y: number, k?: number, animate?: boolean) => void, fit: (box: { x: number, y: number, width: number, height: number }, o?: { maxK?: number, animate?: boolean }) => void, zoomBy: (f: number) => void } | null>(null)
const focusNode = computed(() => layout.value.nodes.find(n => n.role === 'focus') ?? null)
let placed = false

function center(animate = true) {
  const focus = focusNode.value
  if (!focus || !canvas.value) return
  canvas.value.centerOn(focus.x, focus.y, undefined, animate)
}

function showAll() {
  const b = layout.value.bounds
  canvas.value?.fit({ x: b.minX, y: b.minY, width: b.width, height: b.height }, { maxK: 1 })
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
</script>

<template>
  <div class="absolute inset-0">
    <TreeZoomCanvas
      ref="canvas"
      class="absolute inset-0"
      :label="t('tree.interactivePage.canvasLabel')"
    >
      <g
        :key="`links-${props.focusId}-${props.up}-${props.down}-${props.avatars}`"
        class="tree-links"
      >
        <path
          v-for="link in layout.links"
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
          :avatar="props.avatars"
          :focus="node.role === 'focus'"
          :repeated="node.repeated"
          :relation="relation(node)"
          :openable="props.openable"
          @select="emit('select', node.personId)"
          @open="emit('open', node.personId)"
        />
      </g>
    </TreeZoomCanvas>

    <TreeCanvasControls
      :home="nodes.some(node => node.personId === homePersonId)"
      :openable="props.openable"
      repeats
      @zoom="factor => canvas?.zoomBy(factor)"
      @center="center()"
      @show-all="showAll"
    />
  </div>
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
