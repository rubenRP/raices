<script setup lang="ts">
import 'leaflet/dist/leaflet.css'
import type { CircleMarker, Map as LeafletMap } from 'leaflet'
import { formatFuzzyDate } from '#shared/utils/dates'
import { enumLabel } from '#shared/utils/labels'
import { binOf, type PlaceMarker } from '#shared/utils/tree/timeline'

/**
 * OpenStreetMap with one circle per place. Size encodes how many events happened there and colour
 * how old the first one is (one-hue ordinal ramp, darker = older on light; brighter = older on dark).
 */
const props = defineProps<{
  markers: PlaceMarker[]
  bins: number[]
  selectedId: string | null
}>()
const emit = defineEmits<{ select: [placeId: string] }>()
const { t, locale } = useI18n()

const colorMode = useColorMode()
/* Validated ordinal ramps (dataviz checker): oldest bin last. */
const RAMP = {
  light: ['#CF6655', '#B8412F', '#9B2C1F', '#521A14'],
  dark: ['#9B2C1F', '#B8412F', '#CF6655', '#EDBDB3']
}
const ramp = computed(() => RAMP[colorMode.value === 'dark' ? 'dark' : 'light'])

const el = ref<HTMLElement | null>(null)
let map: LeafletMap | null = null
let L: typeof import('leaflet') | null = null
const circles = new Map<string, CircleMarker>()

function colorFor(marker: PlaceMarker): string {
  if (marker.earliestYear === null || !props.bins.length) return ramp.value[0]!
  // bins[0] is the oldest start year; invert so the oldest gets the last (strongest) step.
  const bin = binOf(marker.earliestYear, props.bins)
  return ramp.value[ramp.value.length - 1 - Math.min(bin, ramp.value.length - 1)]!
}

function radiusFor(marker: PlaceMarker): number {
  return Math.min(22, 6 + 2.5 * Math.sqrt(marker.events.length))
}

/** Popup content built with DOM nodes, so names typed by the user are never parsed as HTML. */
function popupContent(marker: PlaceMarker): HTMLElement {
  const root = document.createElement('div')
  root.className = 'timeline-popup'
  const title = document.createElement('p')
  title.className = 'timeline-popup-title'
  title.textContent = marker.name
  root.append(title)
  const list = document.createElement('ul')
  for (const event of marker.events.slice(0, 12)) {
    const item = document.createElement('li')
    const who = new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(event.participants.filter(p => p.role === 'principal').map(p => p.name))
    item.textContent = [formatFuzzyDate(event.date), enumLabel('eventType', event.type), who].filter(Boolean).join(' · ')
    list.append(item)
  }
  root.append(list)
  if (marker.events.length > 12) {
    const more = document.createElement('p')
    more.className = 'timeline-popup-more'
    more.textContent = t('timeline.map.more', { n: marker.events.length - 12 })
    root.append(more)
  }
  return root
}

function draw() {
  if (!map || !L) return
  for (const circle of circles.values()) circle.remove()
  circles.clear()
  for (const marker of props.markers) {
    const circle = L.circleMarker([marker.latitude, marker.longitude], {
      radius: radiusFor(marker),
      color: colorMode.value === 'dark' ? '#171512' : '#ffffff',
      weight: 2,
      fillColor: colorFor(marker),
      fillOpacity: 0.92
    })
    circle.bindPopup(() => popupContent(marker), { maxWidth: 280 })
    circle.bindTooltip(t('timeline.map.tooltip', { place: marker.name, events: t('timeline.eventsCount', marker.events.length) }))
    circle.on('click', () => emit('select', marker.placeId))
    circle.addTo(map)
    circles.set(marker.placeId, circle)
  }
  fitToMarkers()
}

function fitToMarkers() {
  if (!map || !L || !props.markers.length) return
  if (props.markers.length === 1) {
    map.setView([props.markers[0]!.latitude, props.markers[0]!.longitude], 11)
    return
  }
  map.fitBounds(L.latLngBounds(props.markers.map(m => [m.latitude, m.longitude] as [number, number])), { padding: [32, 32], maxZoom: 12 })
}

function focusPlace(placeId: string | null) {
  if (!map || !placeId) return
  const circle = circles.get(placeId)
  if (!circle) return
  map.flyTo(circle.getLatLng(), Math.max(map.getZoom(), 10), { duration: 0.6 })
  circle.openPopup()
}

onMounted(async () => {
  L = await import('leaflet')
  if (!el.value) return
  map = L.map(el.value, { zoomControl: true, attributionControl: true, scrollWheelZoom: true }).setView([42.6, -6.0], 7)
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map)
  draw()
  focusPlace(props.selectedId)
  // The container may resize with the layout (sidebar, mobile stacking).
  resizeObserver = new ResizeObserver(() => map?.invalidateSize())
  resizeObserver.observe(el.value)
})

let resizeObserver: ResizeObserver | null = null
onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  map?.remove()
  map = null
})

watch(() => [props.markers, props.bins, colorMode.value], draw)
watch(() => props.selectedId, id => focusPlace(id))

defineExpose({ fitToMarkers })
</script>

<template>
  <div
    ref="el"
    class="timeline-map size-full rounded-lg ring-1 ring-default overflow-hidden"
    role="region"
    :aria-label="t('timeline.map.label')"
  />
</template>

<style scoped>
.timeline-map {
  z-index: 0;
  background: var(--ui-bg-muted);
}

:global(.dark .timeline-map .leaflet-tile-pane) {
  filter: brightness(0.7) invert(1) contrast(0.9) hue-rotate(200deg) saturate(0.35);
}

:global(.timeline-popup) {
  font-family: var(--font-sans);
  font-size: 0.75rem;
  line-height: 1.35;
}

:global(.timeline-popup-title) {
  font-weight: 600;
  font-size: 0.85rem;
  margin: 0 0 0.25rem;
}

:global(.timeline-popup ul) {
  margin: 0;
  padding-left: 1rem;
  list-style: disc;
}

:global(.timeline-popup-more) {
  margin: 0.25rem 0 0;
  opacity: 0.7;
}
</style>
