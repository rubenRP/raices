<script setup lang="ts">
import type { PersonSummary } from '#shared/types/api'
import { lifeSpan, vitalLine } from '#shared/utils/format'
import { enumLabel } from '#shared/utils/labels'
import { displayName, surnames } from '#shared/utils/names'
import { sectorPath, layoutFan, type FanSector } from '#shared/utils/tree/fan'
import { buildIndex } from '#shared/utils/tree/graph'
import { ancestorLabel, bestInk, fitText, generationLabel, resolveFocus } from '#shared/utils/tree/view'

const route = useRoute()
const { t } = useI18n()
const colorMode = useColorMode()
const { graph, pending } = useGraph()
const { settings } = useAppSettings()

const index = computed(() => buildIndex(graph.value))
const focusId = computed(() => resolveFocus(index.value, route.query.person, settings.value.homePersonId))

type ColorMode = 'sex' | 'branch' | 'completeness'
const GENERATION_ITEMS = [3, 4, 5, 6, 7, 8].map(n => ({ label: t('tree.generationsCount', { n }), value: n }))
const SWEEP_ITEMS = [{ label: '180°', value: 180 }, { label: '240°', value: 240 }, { label: '360°', value: 360 }]
const COLOR_ITEMS: Array<{ label: string, value: ColorMode }> = [
  { label: t('tree.fanPage.colorBySex'), value: 'sex' },
  { label: t('tree.fanPage.colorByBranch'), value: 'branch' },
  { label: t('tree.fanPage.colorByData'), value: 'completeness' }
]
const generations = ref(5)
const sweep = ref(240)
const mode = ref<ColorMode>('sex')

/*
 * Palettes validated with the dataviz checker against this app's surfaces:
 * - branch: categorical slots 1–4 (blue, orange, aqua, yellow); every neighbour pair, including
 *   the 4→1 wrap of a 360° fan, passes CVD ΔE ≥ 8 and normal-vision ΔE ≥ 15 in both modes.
 *   Light orange/aqua/yellow sit under 3:1, so sectors always carry names and a legend.
 * - completeness: one-hue moss ordinal ramp, monotone lightness, light end ≥ 2:1.
 */
const PALETTES = {
  light: {
    branch: ['#257de0', '#f47230', '#00b894', '#f2a600'],
    completeness: ['#9DB883', '#628347', '#3C522D'],
    ink: { dark: '#1E1A15', light: '#FBF8F2' }
  },
  dark: {
    branch: ['#338ced', '#e76624', '#00a888', '#d28e05'],
    completeness: ['#4C6837', '#7F9F62', '#B5CC9C'],
    ink: { dark: '#171411', light: '#F8F4EC' }
  }
} as const
const palette = computed(() => PALETTES[colorMode.value === 'dark' ? 'dark' : 'light'])

const COMPLETENESS_LABELS = [t('tree.fanPage.noBirthData'), t('tree.fanPage.birthDateOrPlace'), t('tree.fanPage.birthDateAndPlace')]
const BAND = 6

const layout = computed(() => focusId.value
  ? layoutFan(index.value, focusId.value, { generations: generations.value, sweep: sweep.value })
  : null)

function completeness(p: PersonSummary): number {
  const hasDate = !!p.birth?.date
  const hasPlace = !!p.birth?.placeName
  return hasDate && hasPlace ? 2 : hasDate || hasPlace ? 1 : 0
}

/** Branch (0–3) of an ancestor = which grandparent line it belongs to; null for the centre and parents. */
function branchOf(number: number): number | null {
  if (number < 4) return null
  let n = number
  while (n > 7) n = Math.floor(n / 2)
  return n - 4
}

interface Paint {
  fill: string
  fillOpacity: number
  band: string | null
  ink: string
}

function paint(person: PersonSummary, number: number): Paint {
  if (mode.value === 'completeness') {
    const fill = palette.value.completeness[completeness(person)]!
    return { fill, fillOpacity: 1, band: null, ink: bestInk(fill, palette.value.ink.dark, palette.value.ink.light) }
  }
  if (mode.value === 'branch') {
    const branch = branchOf(number)
    if (branch === null) return { fill: 'var(--ui-bg-accented)', fillOpacity: 1, band: null, ink: 'var(--ui-text-highlighted)' }
    const color = palette.value.branch[branch]!
    return { fill: color, fillOpacity: 0.28, band: color, ink: 'var(--ui-text-highlighted)' }
  }
  return { fill: `var(--tree-${person.sex}-soft)`, fillOpacity: 1, band: `var(--tree-${person.sex})`, ink: 'var(--ui-text-highlighted)' }
}

const FONT: Record<number, number> = { 2: 13, 3: 12, 4: 11, 5: 10.5, 6: 10, 7: 9, 8: 8 }

function labelLines(sector: FanSector, person: PersonSummary): Array<{ text: string, size: number, weight: number }> {
  const size = FONT[sector.generation] ?? 8
  const width = sector.label.maxWidth
  const room = Math.floor(sector.label.maxHeight / (size * 1.25))
  if (sector.label.mode === 'radial' || room < 2) {
    const name = [person.givenNames, person.surname1].filter(Boolean).join(' ') || displayName(person)
    return [{ text: fitText(name + (sector.repeated ? ' ↻' : ''), width, size), size, weight: 600 }]
  }
  const lines = [
    { text: fitText((person.givenNames || displayName(person)) + (sector.repeated ? ' ↻' : ''), width, size), size, weight: 600 },
    { text: fitText(person.givenNames ? surnames(person) : '', width, size - 0.5), size: size - 0.5, weight: 500 }
  ]
  if (room >= 3 && sector.generation <= 4) lines.push({ text: fitText(lifeSpan(person), width, size - 1.5), size: size - 1.5, weight: 400 })
  return lines.filter(l => l.text)
}

interface SectorItem {
  sector: FanSector
  person: PersonSummary | null
  /** Known child of an empty sector, to link "add parent" to. */
  childId: string | null
  paint: Paint | null
  band: string | null
  lines: Array<{ text: string, size: number, weight: number }>
}

const sectors = computed<SectorItem[]>(() => {
  const all = layout.value?.sectors ?? []
  const byNumber = new Map(all.map(s => [s.number, s.personId]))
  return all.flatMap((sector): SectorItem[] => {
    const person = sector.personId ? index.value.persons.get(sector.personId) ?? null : null
    if (!person) {
      // Only show the gap when the child is known: an unknown parent to research.
      const childId = sector.number < 4 ? layout.value?.center.personId : byNumber.get(Math.floor(sector.number / 2))
      if (!childId) return []
      return [{ sector, person: null, childId, paint: null, band: null, lines: [] }]
    }
    const p = paint(person, sector.number)
    return [{
      sector,
      person,
      childId: null,
      paint: p,
      band: p.band ? sectorPath(sector.outerRadius - BAND, sector.outerRadius, sector.startAngle, sector.endAngle) : null,
      lines: labelLines(sector, person)
    }]
  })
})

const centerPerson = computed(() => (layout.value?.center.personId ? index.value.persons.get(layout.value.center.personId) ?? null : null))
const centerPaint = computed(() => (centerPerson.value ? paint(centerPerson.value, 1) : null))
const centerLines = computed(() => {
  const p = centerPerson.value
  if (!p) return []
  const width = (layout.value?.center.radius ?? 72) * 1.6
  return [
    { text: fitText(p.givenNames || displayName(p), width, 14), size: 14, weight: 700 },
    { text: fitText(p.givenNames ? surnames(p) : '', width, 12.5), size: 12.5, weight: 500 },
    { text: fitText(lifeSpan(p), width, 11), size: 11, weight: 400 }
  ].filter(l => l.text)
})

const legend = computed(() => {
  if (mode.value === 'completeness') {
    return palette.value.completeness.map((color, i) => ({ color, label: COMPLETENESS_LABELS[i]!, band: false }))
  }
  if (mode.value === 'branch') {
    const slots = layout.value?.sectors ?? []
    return palette.value.branch.map((color, i) => {
      const number = 4 + i
      const id = slots.find(s => s.number === number)?.personId
      const person = id ? index.value.persons.get(id) : null
      const sex = person?.sex ?? (i % 2 === 0 ? 'male' : 'female')
      const relation = ancestorLabel(number, sex)
      const label = person
        ? t('tree.fanPage.branchOf', { name: displayName(person), relation })
        : t(sex === 'female' ? 'tree.fanPage.branchOfUnknownFemale' : 'tree.fanPage.branchOfUnknownMale', { relation })
      return { color, label, band: true }
    })
  }
  return [
    { color: 'var(--tree-male)', label: enumLabel('sex', 'male'), band: true },
    { color: 'var(--tree-female)', label: enumLabel('sex', 'female'), band: true },
    { color: 'var(--tree-unknown)', label: t('tree.unspecifiedSex'), band: true }
  ]
})

/* --------------------------------- tooltip -------------------------------- */

const area = ref<HTMLElement | null>(null)
const hover = ref<{ x: number, y: number, title: string, lines: string[] } | null>(null)

function describe(person: PersonSummary | null, number: number, childId: string | null, repeatedOf: number | null): { title: string, lines: string[] } {
  if (!person) {
    const child = childId ? index.value.persons.get(childId) : null
    return {
      title: t(number % 2 === 0 ? 'tree.fanPage.unknownFather' : 'tree.fanPage.unknownMother'),
      lines: [child ? t('tree.fanPage.gapOf', { name: displayName(child) }) : t('tree.fanPage.gap'), t('tree.fanPage.clickToAdd')]
    }
  }
  return {
    title: displayName(person),
    lines: [
      number === 1 ? t('tree.focusPersonTitle') : ancestorLabel(number, person.sex),
      person.birth ? `${enumLabel('eventType', person.birth.type === 'baptism' ? 'baptism' : 'birth')}: ${vitalLine(person.birth)}` : t('tree.fanPage.birthUnknown'),
      person.death ? `${enumLabel('eventType', person.death.type === 'burial' ? 'burial' : 'death')}: ${vitalLine(person.death)}` : '',
      repeatedOf ? t('tree.fanPage.alsoAs', { n: repeatedOf }) : ''
    ].filter(Boolean)
  }
}

function onHover(event: PointerEvent, person: PersonSummary | null, number: number, childId: string | null = null, repeatedOf: number | null = null) {
  const rect = area.value?.getBoundingClientRect()
  if (!rect) return
  hover.value = { x: event.clientX - rect.left, y: event.clientY - rect.top, ...describe(person, number, childId, repeatedOf) }
}

const tooltipStyle = computed(() => {
  if (!hover.value || !area.value) return {}
  const width = area.value.clientWidth
  const left = Math.min(hover.value.x + 14, width - 260)
  return { left: `${Math.max(8, left)}px`, top: `${hover.value.y + 14}px` }
})

/* ------------------------------ interactions ------------------------------ */

function refocus(personId: string) {
  void navigateTo({ query: { ...route.query, person: personId } }, { replace: true })
}

const pickerValue = computed({
  get: () => focusId.value,
  set: (value: string | null | undefined) => value && refocus(value)
})

const canvas = ref<{ fit: (box: { x: number, y: number, width: number, height: number }, o?: { maxK?: number, animate?: boolean, padding?: number }) => void, zoomBy: (f: number) => void } | null>(null)

function fitAll(animate = true) {
  const box = layout.value?.box
  if (!box || !canvas.value) return
  canvas.value.fit(box, { maxK: 1.2, animate, padding: 20 })
}

let placed = false
watch([() => layout.value?.box, canvas], async ([box, c]) => {
  if (!box || !c) return
  await nextTick()
  fitAll(placed)
  placed = true
}, { immediate: true })

/** Accessible alternative to the chart: ancestors by generation. */
const listByGeneration = computed(() => {
  const groups = new Map<number, Array<{ number: number, person: PersonSummary, repeated: boolean }>>()
  for (const s of layout.value?.sectors ?? []) {
    const person = s.personId ? index.value.persons.get(s.personId) : null
    if (!person) continue
    const list = groups.get(s.generation) ?? []
    list.push({ number: s.number, person, repeated: s.repeated })
    groups.set(s.generation, list)
  }
  return [...groups.entries()].map(([generation, people]) => ({ generation, people }))
})
/** «Padres», «Abuelos»… up to the 6th generation, then «Generación 7». */
const generationName = (generation: number) => (generation <= 6 ? generationLabel(generation) : t('tree.fanPage.generationN', { n: generation }))
</script>

<template>
  <AppPage
    id="fan"
    :title="t('tree.fan')"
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
              :placeholder="t('tree.fanPage.pickerPlaceholder')"
            />
          </div>
          <USelect
            v-model="generations"
            :items="GENERATION_ITEMS"
            class="w-40 shrink-0"
            :aria-label="t('tree.generations')"
          />
          <USelect
            v-model="sweep"
            :items="SWEEP_ITEMS"
            class="w-24 shrink-0"
            :aria-label="t('tree.fanPage.sweep')"
          />
          <USelect
            v-model="mode"
            :items="COLOR_ITEMS"
            class="w-44 shrink-0"
            :aria-label="t('tree.fanPage.colorMeaning')"
          />
        </template>
      </UDashboardToolbar>
    </template>

    <div
      ref="area"
      class="relative flex-1 min-h-[28rem] overflow-hidden bg-muted/40"
    >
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
      <template v-else-if="layout">
        <TreeZoomCanvas
          ref="canvas"
          class="absolute inset-0"
          :label="t('tree.fanPage.canvasLabel')"
        >
          <g @pointerleave="hover = null">
            <path
              v-if="centerPerson && centerPaint"
              :d="layout.center.path"
              class="fan-sector"
              :style="{ fill: centerPaint.fill, fillOpacity: centerPaint.fillOpacity }"
              @pointermove="onHover($event, centerPerson, 1)"
              @click="navigateTo(`/people/${centerPerson.id}`)"
            />
            <g
              v-for="item in sectors"
              :key="item.sector.number"
            >
              <template v-if="item.person && item.paint">
                <path
                  :d="item.sector.path"
                  class="fan-sector"
                  :style="{ fill: item.paint.fill, fillOpacity: item.paint.fillOpacity }"
                  @pointermove="onHover($event, item.person, item.sector.number, null, item.sector.firstNumber)"
                  @click="refocus(item.person.id)"
                />
                <path
                  v-if="item.band"
                  :d="item.band"
                  class="fan-band"
                  :style="{ fill: item.paint.band ?? undefined }"
                />
                <path
                  :d="item.sector.path"
                  class="fan-outline"
                  :class="{ 'is-repeated': item.sector.repeated }"
                />
                <g
                  class="fan-label"
                  :transform="`translate(${item.sector.label.x},${item.sector.label.y}) rotate(${item.sector.label.rotate})`"
                  :style="{ fill: item.paint.ink }"
                >
                  <text
                    v-for="(line, i) in item.lines"
                    :key="i"
                    :y="(i - (item.lines.length - 1) / 2) * line.size * 1.25"
                    text-anchor="middle"
                    dominant-baseline="central"
                    :font-size="line.size"
                    :font-weight="line.weight"
                  >
                    {{ line.text }}
                  </text>
                </g>
              </template>
              <path
                v-else
                :d="item.sector.path"
                class="fan-empty"
                @pointermove="onHover($event, null, item.sector.number, item.childId)"
                @click="item.childId && navigateTo(`/people/${item.childId}`)"
              />
            </g>
            <g
              v-if="centerPerson && centerPaint"
              class="fan-label"
              :transform="`translate(0,${layout.center.labelY})`"
              :style="{ fill: centerPaint.ink }"
            >
              <text
                v-for="(line, i) in centerLines"
                :key="i"
                :y="(i - (centerLines.length - 1) / 2) * line.size * 1.3"
                text-anchor="middle"
                dominant-baseline="central"
                :font-size="line.size"
                :font-weight="line.weight"
              >
                {{ line.text }}
              </text>
            </g>
          </g>
        </TreeZoomCanvas>

        <div
          v-if="hover"
          class="pointer-events-none absolute z-10 w-60 rounded-md bg-default/95 px-3 py-2 shadow-lg ring-1 ring-default"
          :style="tooltipStyle"
          role="status"
        >
          <p class="font-medium text-highlighted text-sm">
            {{ hover.title }}
          </p>
          <p
            v-for="line in hover.lines"
            :key="line"
            class="text-xs text-muted"
          >
            {{ line }}
          </p>
        </div>

        <div class="absolute right-3 top-3 flex flex-col gap-1">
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

        <div class="absolute left-3 bottom-3 rounded-md bg-default/90 ring-1 ring-default px-3 py-2 text-xs text-muted space-y-1 max-w-[calc(100%-1.5rem)] sm:max-w-sm">
          <p
            v-for="entry in legend"
            :key="entry.label"
            class="flex items-center gap-2"
          >
            <span
              class="legend-swatch"
              :class="{ 'is-band': entry.band }"
              :style="{ '--swatch': entry.color }"
            />
            <span class="truncate">{{ entry.label }}</span>
          </p>
          <p class="flex items-center gap-2">
            <span class="legend-swatch is-empty" />{{ t('tree.fanPage.undiscovered') }}
          </p>
          <p class="flex items-center gap-2">
            <span
              class="w-3 text-center"
              aria-hidden="true"
            >↻</span>{{ t('tree.repeated') }}
          </p>
        </div>
      </template>
    </div>

    <details
      v-if="listByGeneration.length"
      class="border-t border-default px-4 sm:px-6 py-3 text-sm"
    >
      <summary class="cursor-pointer text-muted hover:text-default">
        {{ t('tree.fanPage.showList') }}
      </summary>
      <div class="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <section
          v-for="group in listByGeneration"
          :key="group.generation"
        >
          <h3 class="font-display font-semibold text-highlighted mb-1">
            {{ generationName(group.generation) }}
          </h3>
          <ul class="space-y-0.5">
            <li
              v-for="entry in group.people"
              :key="entry.number"
            >
              <NuxtLink
                :to="`/people/${entry.person.id}`"
                class="hover:text-primary"
              >
                {{ displayName(entry.person) }}
              </NuxtLink>
              <span class="text-muted"> · {{ ancestorLabel(entry.number, entry.person.sex) }}<template v-if="lifeSpan(entry.person)"> · {{ lifeSpan(entry.person) }}</template><template v-if="entry.repeated"> · {{ t('tree.fanPage.repeatedShort') }}</template></span>
            </li>
          </ul>
        </section>
      </div>
    </details>
  </AppPage>
</template>

<style scoped>
.fan-sector {
  cursor: pointer;
  transition: filter 120ms;
}

.fan-sector:hover {
  filter: brightness(0.96) saturate(1.1);
}

.fan-band {
  pointer-events: none;
}

.fan-outline {
  fill: none;
  stroke: var(--ui-bg);
  stroke-width: 2;
  pointer-events: none;
}

.fan-outline.is-repeated {
  stroke: var(--ui-text-dimmed);
  stroke-width: 1.5;
  stroke-dasharray: 4 3;
}

.fan-empty {
  fill: transparent;
  stroke: var(--ui-border-accented);
  stroke-width: 1.25;
  stroke-dasharray: 5 4;
  cursor: pointer;
}

.fan-empty:hover {
  fill: var(--ui-bg-elevated);
  stroke: var(--ui-primary);
}

.fan-label {
  pointer-events: none;
}

.legend-swatch {
  display: inline-block;
  flex: none;
  width: 0.85rem;
  height: 0.85rem;
  border-radius: 0.2rem;
  background: var(--swatch);
}

.legend-swatch.is-band {
  background: color-mix(in srgb, var(--swatch) 28%, var(--ui-bg));
  box-shadow: inset 0 -4px 0 var(--swatch);
}

.legend-swatch.is-empty {
  background: transparent;
  border: 1.25px dashed var(--ui-border-accented);
}
</style>
