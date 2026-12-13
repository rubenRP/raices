<script setup lang="ts">
import { select } from 'd3-selection'
import { zoom, zoomIdentity, type ZoomBehavior } from 'd3-zoom'

/**
 * Pannable, zoomable SVG surface for the tree charts (drag to move, wheel or pinch to zoom).
 * The slot is drawn in chart coordinates; `fit`, `centerOn` and `zoomBy` move the camera.
 */
const props = withDefaults(defineProps<{
  label: string
  minScale?: number
  maxScale?: number
}>(), { minScale: 0.1, maxScale: 2.5 })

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
function fit(box: { x: number, y: number, width: number, height: number }, options: { padding?: number, maxK?: number, animate?: boolean } = {}) {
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

defineExpose({ centerOn, fit, zoomBy })
</script>

<template>
  <svg
    ref="svg"
    class="tree-canvas block size-full touch-none select-none"
    role="group"
    :aria-label="props.label"
  >
    <defs>
      <clipPath
        id="tree-avatar-clip"
        clipPathUnits="objectBoundingBox"
      >
        <circle
          cx="0.5"
          cy="0.5"
          r="0.5"
        />
      </clipPath>
      <slot name="defs" />
    </defs>
    <g :transform="`translate(${transform.x},${transform.y}) scale(${transform.k})`">
      <slot />
    </g>
  </svg>
</template>

<style scoped>
.tree-canvas {
  cursor: grab;
}

.tree-canvas:active {
  cursor: grabbing;
}
</style>
