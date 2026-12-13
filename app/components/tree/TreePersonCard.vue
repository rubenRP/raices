<script setup lang="ts">
import type { PersonSummary } from '#shared/types/api'
import { formatFuzzyDate } from '#shared/utils/dates'
import { lifeSpan } from '#shared/utils/format'
import { displayName, initials, surnames } from '#shared/utils/names'
import { fitText } from '#shared/utils/tree/view'

/**
 * A person as an SVG card, drawn with its top-left corner at (0, 0). Click or Space selects
 * (e.g. re-centres the tree); the corner button, double click or Enter opens the person's page.
 */
const props = withDefaults(defineProps<{
  person: PersonSummary
  width: number
  height: number
  /** compact: name on two lines and the life span; wide: full name, birth and death. */
  variant?: 'compact' | 'wide'
  focus?: boolean
  repeated?: boolean
  /** Extra text for screen readers, e.g. "abuelo paterno". */
  relation?: string
}>(), { variant: 'compact', focus: false, repeated: false, relation: undefined })

const emit = defineEmits<{ select: [], open: [] }>()

const avatarR = computed(() => (props.variant === 'wide' ? 16 : 18))
const avatarCx = computed(() => 10 + avatarR.value)
const textX = computed(() => avatarCx.value + avatarR.value + 10)
const textWidth = computed(() => props.width - textX.value - (props.variant === 'wide' ? 10 : 22))

const accent = computed(() => `var(--tree-${props.person.sex})`)
const soft = computed(() => `var(--tree-${props.person.sex}-soft)`)

const lines = computed(() => {
  const p = props.person
  const w = textWidth.value
  if (props.variant === 'wide') {
    const birth = p.birth ? `${p.birth.type === 'baptism' ? 'bau.' : 'n.'} ${[formatFuzzyDate(p.birth.date), p.birth.placeName].filter(Boolean).join(', ')}` : ''
    const death = p.death ? `${p.death.type === 'burial' ? 'ent.' : '†'} ${[formatFuzzyDate(p.death.date), p.death.placeName].filter(Boolean).join(', ')}` : (p.living ? 'Vive' : '')
    return [
      { text: fitText(displayName(p), w, 12.5), size: 12.5, weight: 600, muted: false },
      { text: fitText(birth.trim(), w, 11), size: 11, weight: 400, muted: true },
      { text: fitText(death.trim(), w, 11), size: 11, weight: 400, muted: true }
    ]
  }
  const given = p.givenNames.trim() || (surnames(p) ? '' : displayName(p))
  return [
    { text: fitText(given || surnames(p), w, 13), size: 13, weight: 600, muted: false },
    { text: given ? fitText(surnames(p), w, 12) : '', size: 12, weight: 500, muted: false },
    { text: fitText(lifeSpan(p) || p.occupation || '', w, 11), size: 11, weight: 400, muted: true }
  ]
})

const lineY = computed(() => {
  const h = props.height
  return props.variant === 'wide' ? [h / 2 - 9, h / 2 + 6, h / 2 + 20] : [h / 2 - 10, h / 2 + 5, h / 2 + 20]
})

const ariaLabel = computed(() => [
  displayName(props.person),
  props.relation,
  lifeSpan(props.person),
  props.repeated ? 'aparece más de una vez en el árbol' : '',
  'Intro abre la ficha, espacio centra el árbol en esta persona'
].filter(Boolean).join('. '))

function onKey(event: KeyboardEvent) {
  if (event.key === 'Enter') {
    event.preventDefault()
    emit('open')
  } else if (event.key === ' ') {
    event.preventDefault()
    emit('select')
  }
}
</script>

<template>
  <g
    class="tree-card"
    :class="{ 'is-focus': props.focus }"
    role="button"
    tabindex="0"
    :aria-label="ariaLabel"
    @click="emit('select')"
    @dblclick.stop="emit('open')"
    @keydown="onKey"
  >
    <title>{{ displayName(props.person) }}</title>
    <rect
      class="tree-card-bg"
      :width="props.width"
      :height="props.height"
      rx="8"
      :stroke-dasharray="props.repeated ? '5 4' : undefined"
    />
    <rect
      x="0"
      y="0"
      width="4"
      :height="props.height"
      rx="2"
      :style="{ fill: accent }"
    />
    <circle
      :cx="avatarCx"
      :cy="props.height / 2"
      :r="avatarR"
      :style="{ fill: soft, stroke: accent }"
      stroke-width="1.5"
    />
    <image
      v-if="props.person.photoMediaId"
      :href="`/api/media/${props.person.photoMediaId}/file`"
      :x="avatarCx - avatarR"
      :y="props.height / 2 - avatarR"
      :width="avatarR * 2"
      :height="avatarR * 2"
      preserveAspectRatio="xMidYMid slice"
      clip-path="url(#tree-avatar-clip)"
    />
    <text
      v-else
      :x="avatarCx"
      :y="props.height / 2"
      text-anchor="middle"
      dominant-baseline="central"
      font-size="12"
      font-weight="600"
      :style="{ fill: accent }"
    >
      {{ initials(props.person) }}
    </text>
    <template
      v-for="(line, i) in lines"
      :key="i"
    >
      <text
        v-if="line.text"
        :x="textX"
        :y="lineY[i]"
        dominant-baseline="central"
        :font-size="line.size"
        :font-weight="line.weight"
        :class="line.muted ? 'tree-text-muted' : 'tree-text'"
      >
        {{ line.text }}
      </text>
    </template>
    <g
      v-if="props.repeated"
      :transform="`translate(${props.width - (props.variant === 'wide' ? 12 : 30)}, ${props.height - 12})`"
    >
      <title>Aparece más de una vez: antepasado común por varias líneas</title>
      <text
        text-anchor="middle"
        dominant-baseline="central"
        font-size="12"
        class="tree-text-muted"
      >
        ↻
      </text>
    </g>
    <g
      v-if="props.variant === 'compact'"
      class="tree-open"
      :transform="`translate(${props.width - 14}, 14)`"
      role="link"
      :aria-label="`Abrir la ficha de ${displayName(props.person)}`"
      @click.stop="emit('open')"
      @dblclick.stop
    >
      <title>Abrir ficha</title>
      <circle r="10" />
      <path
        d="M-3.5,3.5L3.5,-3.5M-1.5,-3.5H3.5V1.5"
        fill="none"
        stroke-width="1.6"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </g>
  </g>
</template>

<style scoped>
.tree-card {
  cursor: pointer;
  outline: none;
}

.tree-card-bg {
  fill: var(--ui-bg-elevated);
  stroke: var(--ui-border-accented);
  stroke-width: 1;
  transition: stroke 150ms, filter 150ms;
}

.tree-card:hover .tree-card-bg {
  stroke: var(--ui-text-dimmed);
}

.tree-card.is-focus .tree-card-bg {
  stroke: var(--ui-primary);
  stroke-width: 2.5;
}

.tree-card:focus-visible .tree-card-bg {
  stroke: var(--ui-primary);
  stroke-width: 3;
}

.tree-text {
  fill: var(--ui-text-highlighted);
}

.tree-text-muted {
  fill: var(--ui-text-muted);
  font-variant-numeric: tabular-nums;
}

.tree-open circle {
  fill: transparent;
  transition: fill 150ms;
}

.tree-open path {
  stroke: var(--ui-text-dimmed);
}

.tree-open:hover circle {
  fill: var(--ui-bg-accented);
}

.tree-open:hover path {
  stroke: var(--ui-primary);
}
</style>
