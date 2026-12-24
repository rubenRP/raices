<script setup lang="ts">
import { layoutFullTree } from '#shared/utils/tree/full'
import type { TreeIndex } from '#shared/utils/tree/graph'
import { cardWidth } from '#shared/utils/tree/view'

/**
 * The whole tree on a canvas to pan and zoom: everyone once, with all their families. The place of
 * each person does not depend on `focusId`, which only marks them and the lines to their relatives.
 * It fills its parent, which has to be positioned.
 */
const props = defineProps<{
  index: TreeIndex
  focusId: string
  /** Shows the circle with the photo or the initials, on wider cards. */
  avatars?: boolean
}>()
const emit = defineEmits<{ select: [personId: string], open: [personId: string] }>()

const { t } = useI18n()
const homePersonId = useHomePersonId()

const layout = computed(() => layoutFullTree(props.index, cardWidth(props.avatars)))
const W = computed(() => layout.value.nodeWidth)
const H = computed(() => layout.value.nodeHeight)
const focusNode = computed(() => layout.value.nodes.find(n => n.personId === props.focusId) ?? null)

/** The lines of the focus person's families go last, over the rest. */
const links = computed(() => {
  const own = new Set([
    ...(props.index.childFamilies.get(props.focusId) ?? []).map(link => link.family.id),
    ...(props.index.partnerFamilies.get(props.focusId) ?? []).map(family => family.id)
  ])
  return layout.value.links
    .map(link => ({ ...link, highlighted: own.has(link.familyId) }))
    .sort((a, b) => Number(a.highlighted) - Number(b.highlighted))
})

/** Below this scale the names cannot be read, so going to someone also zooms in. */
const READABLE = 0.6

const canvas = useTemplateRef('canvas')

function center() {
  const focus = focusNode.value
  if (focus) canvas.value?.centerOn(focus.x, focus.y, Math.max(canvas.value.scale(), READABLE))
}

function showAll(animate = true) {
  const b = layout.value.bounds
  // The padding keeps the bottom row clear of the legend.
  canvas.value?.fit({ x: b.minX, y: b.minY, width: b.width, height: b.height }, { padding: 64, maxK: 1, animate })
}

onMounted(() => nextTick(() => showAll(false)))
watch(() => props.focusId, center)
// The cards move when their width changes: keep the focus person in view, or everyone.
watch(() => props.avatars, () => {
  if ((canvas.value?.scale() ?? 0) >= READABLE) center()
  else showAll()
}, { flush: 'post' })
</script>

<template>
  <div class="absolute inset-0">
    <TreeZoomCanvas
      ref="canvas"
      class="absolute inset-0"
      :min-scale="0.01"
      :label="t('tree.fullPage.canvasLabel')"
    >
      <!-- Hundreds of cards: moving the camera must not go through them again. -->
      <g v-memo="[layout, links]">
        <path
          v-for="link in links"
          :key="link.key"
          :d="link.d"
          class="tree-link"
          :class="{ 'is-union': link.kind === 'union', 'is-dashed': link.dashed, 'is-highlighted': link.highlighted }"
        />
        <g
          v-for="node in layout.nodes"
          :key="node.personId"
          :transform="`translate(${node.x - W / 2},${node.y - H / 2})`"
        >
          <TreePersonCard
            :person="props.index.persons.get(node.personId)!"
            :width="W"
            :height="H"
            :avatar="props.avatars"
            :focus="node.personId === props.focusId"
            :relation="node.personId === props.focusId ? t('tree.focusPerson') : undefined"
            @select="node.personId === props.focusId ? center() : emit('select', node.personId)"
            @open="emit('open', node.personId)"
          />
        </g>
      </g>
    </TreeZoomCanvas>

    <TreeCanvasControls
      :home="!!homePersonId && props.index.persons.has(homePersonId)"
      :dashed="links.some(link => link.dashed)"
      openable
      @zoom="factor => canvas?.zoomBy(factor)"
      @center="center"
      @show-all="showAll()"
    />
  </div>
</template>

<style scoped>
.tree-link {
  fill: none;
  stroke: var(--tree-line);
  stroke-width: 1.5;
}

.tree-link.is-union {
  stroke-width: 2;
}

.tree-link.is-dashed {
  stroke-dasharray: 5 4;
}

.tree-link.is-highlighted {
  stroke: var(--ui-primary);
  stroke-width: 2.5;
}
</style>
