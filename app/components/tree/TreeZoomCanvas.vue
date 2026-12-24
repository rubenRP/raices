<script setup lang="ts">
import { select } from 'd3-selection'
import { zoom, zoomIdentity, type ZoomBehavior } from 'd3-zoom'

/**
 * Pannable, zoomable SVG surface for the tree charts (drag to move, wheel or pinch to zoom).
 * The slot is drawn in chart coordinates; `fit`, `centerOn` and `zoomBy` move the camera.
 *
 * With `printBox`, the slot is drawn a second time on a sheet that only exists in print: that box
 * of the chart, centred and scaled to the paper whatever the camera shows, and nothing else of
 * the app.
 */
defineOptions({ inheritAttrs: false })

type Box = { x: number, y: number, width: number, height: number }

const props = withDefaults(defineProps<{
  label: string
  minScale?: number
  maxScale?: number
  printBox?: Box | null
}>(), { minScale: 0.1, maxScale: 2.5, printBox: null })

/** Room round the printed chart, in chart units, so outer strokes are not clipped. */
const PRINT_MARGIN = 8
const printViewBox = computed(() => {
  const b = props.printBox
  if (!b || b.width <= 0 || b.height <= 0) return null
  return [b.x - PRINT_MARGIN, b.y - PRINT_MARGIN, b.width + 2 * PRINT_MARGIN, b.height + 2 * PRINT_MARGIN].join(' ')
})

const svg = ref<SVGSVGElement | null>(null)
const transform = ref({ x: 0, y: 0, k: 1 })
let behavior: ZoomBehavior<SVGSVGElement, unknown> | null = null
let frame = 0

const reducedMotion = () => import.meta.client && window.matchMedia('(prefers-reduced-motion: reduce)').matches

onMounted(() => {
  if (!svg.value) return
  behavior = zoom<SVGSVGElement, unknown>()
    .scaleExtent([props.minScale, props.maxScale])
    .on('start', (event) => {
      // The user grabbed the chart: stop any camera animation.
      if (event.sourceEvent) cancelAnimationFrame(frame)
    })
    .on('zoom', (event) => {
      transform.value = { x: event.transform.x, y: event.transform.y, k: event.transform.k }
    })
  select(svg.value).call(behavior).on('dblclick.zoom', null)
})

onBeforeUnmount(() => cancelAnimationFrame(frame))

function setTransform(x: number, y: number, k: number) {
  if (!svg.value || !behavior) return
  select(svg.value).call(behavior.transform, zoomIdentity.translate(x, y).scale(k))
}

function animateTo(target: { x: number, y: number, k: number }, duration = 450) {
  cancelAnimationFrame(frame)
  if (reducedMotion() || duration <= 0) {
    setTransform(target.x, target.y, target.k)
    return
  }
  const from = { ...transform.value }
  const started = performance.now()
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
  const step = (now: number) => {
    const t = Math.min(1, (now - started) / duration)
    const e = ease(t)
    setTransform(from.x + (target.x - from.x) * e, from.y + (target.y - from.y) * e, from.k + (target.k - from.k) * e)
    if (t < 1) frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
}

function size() {
  const rect = svg.value?.getBoundingClientRect()
  return { width: rect?.width || 800, height: rect?.height || 600 }
}

const clampScale = (k: number) => Math.min(props.maxScale, Math.max(props.minScale, k))

/** Moves the camera so chart point (x, y) is in the middle of the view. */
function centerOn(x: number, y: number, k = transform.value.k, animate = true) {
  const { width, height } = size()
  const scale = clampScale(k)
  animateTo({ x: width / 2 - x * scale, y: height / 2 - y * scale, k: scale }, animate ? 450 : 0)
}

/** Shows the whole box, never zooming in past `maxK`. */
function fit(box: Box, options: { padding?: number, maxK?: number, animate?: boolean } = {}) {
  const { width, height } = size()
  const padding = options.padding ?? 32
  const k = clampScale(Math.min(
    (width - 2 * padding) / Math.max(box.width, 1),
    (height - 2 * padding) / Math.max(box.height, 1),
    options.maxK ?? 1
  ))
  centerOn(box.x + box.width / 2, box.y + box.height / 2, k, options.animate ?? true)
}

function zoomBy(factor: number) {
  const { width, height } = size()
  const { x, y, k } = transform.value
  const next = clampScale(k * factor)
  // Keep the middle of the view still.
  const cx = (width / 2 - x) / k
  const cy = (height / 2 - y) / k
  animateTo({ x: width / 2 - cx * next, y: height / 2 - cy * next, k: next }, 200)
}

defineExpose({ centerOn, fit, zoomBy, scale: () => transform.value.k })
</script>

<template>
  <svg
    ref="svg"
    v-bind="$attrs"
    class="tree-canvas block size-full touch-none select-none"
    role="group"
    :aria-label="props.label"
  >
    <defs>
      <slot name="defs" />
    </defs>
    <g :transform="`translate(${transform.x},${transform.y}) scale(${transform.k})`">
      <slot />
    </g>
  </svg>
  <Teleport
    v-if="printViewBox"
    to="body"
  >
    <div
      class="tree-print-sheet"
      aria-hidden="true"
      inert
    >
      <svg
        :viewBox="printViewBox"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <slot name="defs" />
        </defs>
        <slot />
      </svg>
    </div>
  </Teleport>
</template>

<style scoped>
.tree-canvas {
  cursor: grab;
}

.tree-canvas:active {
  cursor: grabbing;
}
</style>

<style>
.tree-print-sheet {
  display: none;
}

@media print {
  /* The sheet is the whole printout: the app frame (fixed, full height) would only add pages. */
  body:has(> .tree-print-sheet) > :not(.tree-print-sheet) {
    display: none !important;
  }

  /* Fixed to the page box, so it fills the printable area of any paper size and margin. */
  .tree-print-sheet {
    display: block;
    position: fixed;
    inset: 0;
  }

  .tree-print-sheet > svg {
    display: block;
    width: 100%;
    height: 100%;
  }
}
</style>
