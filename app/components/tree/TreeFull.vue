<script setup lang="ts">
import type { KinGroup } from '#shared/constants/domain'
import { layoutFullTree } from '#shared/utils/tree/full'
import { boundsOf } from '#shared/utils/tree/hourglass'
import type { TreeIndex } from '#shared/utils/tree/graph'
import type { KinSelection } from '#shared/utils/tree/kin'
import { cardWidth, kinLabel } from '#shared/utils/tree/view'

/**
 * A whole tree on a canvas to pan and zoom: everyone once, with all their families. The place of
 * each person does not depend on `focusId`, which only marks them and the lines to their relatives,
 * nor on `kin`, which picks out some of those relatives. It fills its parent, which has to be
 * positioned.
 */
const props = defineProps<{
  index: TreeIndex
  focusId: string
  label: string
  /** What people are to the focus person. */
  relations: ReadonlyMap<string, KinGroup[]>
  /** Relatives that stand out, with the way to them; everyone else is faded. */
  kin?: KinSelection | null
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

/**
 * The lines that stand out go last, over the rest: the way to the relatives picked out, which leaves
 * aside the other children of each family, or else all the lines of the focus person's families.
 */
const links = computed(() => {
  const { kin } = props
  if (kin) {
    const way = layout.value.links.flatMap((link) => {
      const children = kin.families.get(link.familyId)
      if (!children) return []
      const d = link.kind === 'union' ? link.d : link.branches.filter(b => b.childIds.some(id => children.has(id))).map(b => b.d).join('')
      return d ? [{ ...link, key: `way:${link.key}`, d, highlighted: true }] : []
    })
    return [...layout.value.links.map(link => ({ ...link, highlighted: false })), ...way]
  }
  const own = new Set([
    ...(props.index.childFamilies.get(props.focusId) ?? []).map(link => link.family.id),
    ...(props.index.partnerFamilies.get(props.focusId) ?? []).map(family => family.id)
  ])
  return layout.value.links
    .map(link => ({ ...link, highlighted: own.has(link.familyId) }))
    .sort((a, b) => Number(a.highlighted) - Number(b.highlighted))
})

/** Whoever links the relatives picked out is set back, and everyone else further. */
function opacity(personId: string) {
  if (!props.kin || personId === props.focusId || props.kin.chosen.has(personId)) return 1
  return props.kin.people.has(personId) ? 0.6 : 0.3
}

function relation(personId: string) {
  if (personId === props.focusId) return t('tree.focusPerson')
  const groups = props.relations.get(personId)
  return groups && kinLabel(groups, props.index.persons.get(personId)!.sex)
}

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

/** Brings the relatives picked out into view, with the people who link them. */
function showKin(people: ReadonlySet<string>, animate = true) {
  const b = boundsOf(layout.value.nodes.filter(node => people.has(node.personId)), W.value, H.value)
  canvas.value?.fit({ x: b.minX, y: b.minY, width: b.width, height: b.height }, { padding: 64, maxK: 1, animate })
}

onMounted(() => nextTick(() => {
  if (props.kin) showKin(props.kin.people, false)
  else showAll(false)
}))
watch([() => props.focusId, () => props.kin], ([focusId, kin], [previous]) => {
  if (kin) showKin(kin.people)
  else if (focusId !== previous) center()
}, { flush: 'post' })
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
      :label="props.label"
    >
      <!-- Hundreds of cards: moving the camera must not go through them again. -->
      <g v-memo="[layout, links, props.relations]">
        <path
          v-for="link in links"
          :key="link.key"
          :d="link.d"
          class="tree-link"
          :class="{ 'is-union': link.kind === 'union', 'is-dashed': link.dashed, 'is-highlighted': link.highlighted, 'is-faded': props.kin && !link.highlighted }"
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
            :opacity="opacity(node.personId)"
            :relation="relation(node.personId)"
            @select="node.personId === props.focusId ? center() : emit('select', node.personId)"
            @open="emit('open', node.personId)"
          />
        </g>
      </g>
    </TreeZoomCanvas>

    <TreeCanvasControls
      :home="!!homePersonId && props.index.persons.has(homePersonId)"
      :dashed="links.some(link => link.dashed)"
      :faded="!!props.kin"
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

.tree-link.is-faded {
  opacity: 0.5;
}

.tree-link.is-highlighted {
  stroke: var(--ui-primary);
  stroke-width: 2.5;
}
</style>
