<script setup lang="ts">
import type { PersonSummary } from '#shared/types/api'
import { lifeSpan } from '#shared/utils/format'
import { displayName, surnames } from '#shared/utils/names'
import { buildIndex } from '#shared/utils/tree/graph'
import { generationCoverage, layoutPedigree, type PedigreeSlot } from '#shared/utils/tree/pedigree'
import { ancestorLabel, generationLabel } from '#shared/utils/tree/view'

/**
 * Four generations of ancestors of one person as a small horizontal pedigree on a CSS grid (no
 * zoom, unlike the tree page), followed by how complete each generation is. A missing parent of
 * a known person shows as a dashed slot leading to the child's page, where it can be added.
 */
const props = defineProps<{ personId: string }>()

const GENERATIONS = 4
const COVERAGE_GENERATIONS = 5
const ROWS = 2 ** (GENERATIONS - 1)

const { t } = useI18n()
const { graph, pending } = useGraph()
const index = computed(() => buildIndex(graph.value))

interface Cell extends PedigreeSlot {
  person: PersonSummary | null
  /** Grid row (1-based) and rows spanned: each slot is centred on the slots of its parents. */
  row: number
  span: number
  /** «Abuela materna» / "Maternal grandmother", for empty slots and the mobile list. */
  relation: string
  /** At least one parent is known, so the line towards the parents is solid. */
  hasParents: boolean
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const cells = computed<Cell[]>(() => {
  const { slots } = layoutPedigree(index.value, props.personId, { generations: GENERATIONS })
  const known = new Set(slots.filter(s => s.personId).map(s => s.number))
  return slots.map((slot) => {
    const span = 2 ** (GENERATIONS - slot.generation)
    return {
      ...slot,
      person: slot.personId ? index.value.persons.get(slot.personId) ?? null : null,
      row: (slot.number - 2 ** (slot.generation - 1)) * span + 1,
      span,
      relation: capitalize(ancestorLabel(slot.number, slot.role === 'mother' ? 'female' : 'male')),
      hasParents: known.has(2 * slot.number) || known.has(2 * slot.number + 1)
    }
  })
})

const root = computed(() => cells.value.find(c => c.number === 1)?.person ?? null)

const groups = computed(() => [2, 3, 4]
  .map(generation => ({
    generation,
    label: generationLabel(generation),
    cells: cells.value.filter(c => c.generation === generation && c.person)
  }))
  .filter(g => g.cells.length))

const coverage = computed(() => generationCoverage(index.value, props.personId, COVERAGE_GENERATIONS)
  .map(c => ({ ...c, label: generationLabel(c.generation), width: `${(c.found / c.total) * 100}%` })))

/** Bracket lines drawn in the column gap (gap-x-6, so half is 0.75rem): stub and half riser. */
function lineClasses(cell: Cell): string[] {
  if (cell.generation === 1) return []
  return [
    'before:absolute before:-left-3 before:top-1/2 before:w-3 before:border-t before:border-(--tree-line)',
    'after:absolute after:-left-3 after:border-l after:border-(--tree-line)',
    cell.role === 'father' ? 'after:top-1/2 after:bottom-0' : 'after:top-0 after:bottom-1/2',
    cell.person ? '' : 'before:border-dashed after:border-dashed'
  ]
}

/** Stub from a person towards their parents' bracket. */
function stubClasses(cell: Cell): string[] {
  if (cell.generation >= GENERATIONS) return []
  return [
    'after:absolute after:left-full after:top-1/2 after:w-3 after:border-t after:border-(--tree-line)',
    cell.hasParents ? '' : 'after:border-dashed'
  ]
}

function childName(cell: Cell): string {
  const child = cell.childPersonId ? index.value.persons.get(cell.childPersonId) : undefined
  return child ? displayName(child) : ''
}
</script>

<template>
  <USkeleton
    v-if="pending && !graph.persons.length"
    class="h-80"
  />

  <div v-else-if="root">
    <!-- Pedigree (tablet and up) -->
    <div
      class="hidden sm:grid grid-cols-4 gap-x-6"
      :style="{ gridTemplateRows: `repeat(${ROWS}, minmax(3rem, auto))` }"
    >
      <div
        v-for="cell in cells"
        :key="cell.number"
        class="relative flex min-w-0 items-center py-0.5"
        :class="lineClasses(cell)"
        :style="{ gridColumn: cell.generation, gridRow: `${cell.row} / span ${cell.span}` }"
      >
        <NuxtLink
          v-if="cell.person"
          :to="`/people/${cell.person.id}`"
          :title="displayName(cell.person)"
          class="group relative flex min-h-11 w-full min-w-0 flex-col justify-center rounded-xs bg-elevated ring-1 ring-default border-l-[3px] px-2 hover:ring-primary focus-visible:outline-2 focus-visible:outline-primary"
          :class="[stubClasses(cell), cell.generation === 1 ? 'py-2' : 'py-1']"
          :style="{ borderLeftColor: `var(--tree-${cell.person.sex})` }"
        >
          <template v-if="cell.generation < GENERATIONS && cell.person.givenNames.trim() && surnames(cell.person)">
            <span
              class="block truncate font-display leading-tight text-highlighted group-hover:text-primary"
              :class="cell.generation === 1 ? 'text-lg font-medium' : 'text-[0.95rem]'"
            >{{ cell.person.givenNames }}</span>
            <span
              class="block truncate font-display leading-tight text-toned"
              :class="cell.generation === 1 ? 'text-base' : 'text-sm'"
            >{{ surnames(cell.person) }}</span>
          </template>
          <span
            v-else
            class="block truncate font-display text-sm leading-tight text-highlighted group-hover:text-primary"
          >{{ displayName(cell.person) }}</span>
          <span
            v-if="lifeSpan(cell.person)"
            class="mt-0.5 block truncate font-mono text-[0.7rem] text-muted"
          >{{ lifeSpan(cell.person) }}</span>
        </NuxtLink>

        <NuxtLink
          v-else-if="cell.childPersonId"
          :to="`/people/${cell.childPersonId}`"
          :aria-label="t('tree.homePedigree.toResearchLabel', { relation: cell.relation, name: childName(cell) })"
          class="flex min-h-11 w-full min-w-0 flex-col justify-center rounded-xs border border-dashed border-accented px-2 py-1 text-muted hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span class="block truncate font-display text-sm italic leading-tight">{{ cell.relation }}</span>
          <span class="mt-0.5 block truncate font-mono text-[0.7rem]">{{ t('tree.homePedigree.toResearch') }}</span>
        </NuxtLink>
      </div>
    </div>

    <!-- List by generation (phones) -->
    <div class="space-y-5 sm:hidden">
      <PersonChip
        :person="root"
        size="lg"
      />
      <div
        v-for="group in groups"
        :key="group.generation"
      >
        <p class="label-caps">
          {{ group.label }}
        </p>
        <ul class="mt-2 space-y-2.5">
          <li
            v-for="cell in group.cells"
            :key="cell.number"
          >
            <PersonChip
              :person="cell.person!"
              size="sm"
              :detail="[cell.relation, lifeSpan(cell.person!)].filter(Boolean).join(' · ')"
            />
          </li>
        </ul>
      </div>
    </div>

    <!-- How complete each generation is. Columns follow the width of their labels, to keep them on one line where they fit. -->
    <div class="@container mt-6 border-t border-default pt-4">
      <ul class="grid grid-cols-2 gap-x-4 gap-y-4 @xl:grid-cols-[repeat(4,auto)] @xl:gap-x-6">
        <li
          v-for="c in coverage"
          :key="c.generation"
          class="flex flex-col justify-between"
          :aria-label="t('tree.homePedigree.coverage', { label: c.label, found: c.found, total: c.total })"
        >
          <div class="flex items-baseline justify-between gap-x-1">
            <span class="label-caps">{{ c.label }}</span>
            <span class="shrink-0 font-mono text-xs text-muted"><span class="text-highlighted">{{ c.found }}</span>/{{ c.total }}</span>
          </div>
          <div class="mt-1 h-px bg-accented">
            <div
              class="-mt-px h-0.5 bg-primary"
              :style="{ width: c.width }"
            />
          </div>
        </li>
      </ul>
    </div>
  </div>
</template>
