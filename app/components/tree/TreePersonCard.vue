<script setup lang="ts">
import type { PersonSummary } from '#shared/types/api'
import { formatFuzzyDate } from '#shared/utils/dates'
import { lifeSpan } from '#shared/utils/format'
import { displayName, initials, surnames } from '#shared/utils/names'
import { regionCrop } from '#shared/utils/regions'
import { fitMeasured, fitName } from '#shared/utils/tree/view'

/**
 * A person as an SVG card, drawn with its top-left corner at (0, 0). Click or Space selects
 * (e.g. re-centres the tree); the corner button, double click or Enter opens the person's page,
 * unless the card is not `openable`.
 */
const props = withDefaults(defineProps<{
  person: PersonSummary
  width: number
  height: number
  /** compact: name on two lines and the life span; wide: full name, birth and death. */
  variant?: 'compact' | 'wide'
  /** The circle with the photo or the initials; without it the text takes its room. */
  avatar?: boolean
  focus?: boolean
  repeated?: boolean
  /** Below 1 the card is set back, so that others stand out. */
  opacity?: number
  /** Extra text for the tooltip and screen readers, e.g. "abuelo paterno" / "paternal grandfather". */
  relation?: string
  openable?: boolean
}>(), { variant: 'compact', avatar: true, focus: false, repeated: false, opacity: 1, relation: undefined, openable: true })

const emit = defineEmits<{ select: [], open: [] }>()
const { t } = useI18n()

const homePersonId = useHomePersonId()
const isHome = computed(() => props.person.id === homePersonId.value)
const mediaUrl = useMediaUrl()

const measure = useTextWidth()
const clipId = useId()

const RADIUS = 8
const STRIP = 4
/** Line height as a multiple of the font size. */
const LEADING = 1.2

const avatarR = computed(() => (props.variant === 'wide' ? 16 : 18))
const avatarCx = computed(() => 10 + avatarR.value)
/** The photo fills the circle, or stretches past it until the square that shows the person does. */
const photoBox = computed(() => {
  const side = avatarR.value * 2
  const crop = props.person.photoRegion ? regionCrop(props.person.photoRegion) : { x: 0, y: 0, width: 1, height: 1 }
  return {
    x: avatarCx.value - avatarR.value + crop.x * side,
    y: props.height / 2 - avatarR.value + crop.y * side,
    width: crop.width * side,
    height: crop.height * side
  }
})
/** Seal of the root person: over the whole avatar, on the lower right of the photo, or in the corner. */
const seal = computed(() => {
  if (!props.avatar) return { x: props.width - 22, y: props.height - 22, size: 16 }
  const r = props.person.photoMediaId ? avatarR.value * 0.45 : avatarR.value + 0.75
  const offset = props.person.photoMediaId ? avatarR.value * 0.7 : 0
  return { x: avatarCx.value + offset - r, y: props.height / 2 + offset - r, size: r * 2 }
})
const textX = computed(() => (props.avatar ? avatarCx.value + avatarR.value : STRIP) + 10)
/** Room right of the text: the open button (compact), or the padding plus the ↻ mark (wide). */
const textWidth = computed(() => props.width - textX.value - (props.variant === 'wide' ? (props.repeated ? 24 : 12) : 22))

const accent = computed(() => `var(--tree-${props.person.sex})`)
const soft = computed(() => `var(--tree-${props.person.sex}-soft)`)

/** The coloured strip on the left edge, following the card's rounded corners. */
const stripPath = computed(() => {
  const h = props.height
  const top = Math.round((RADIUS - Math.sqrt(RADIUS ** 2 - (RADIUS - STRIP) ** 2)) * 100) / 100
  return `M${STRIP},${top}V${h - top}A${RADIUS},${RADIUS} 0 0 1 0,${h - RADIUS}V${RADIUS}A${RADIUS},${RADIUS} 0 0 1 ${STRIP},${top}Z`
})

interface Line {
  text: string
  size: number
  weight: number
  muted: boolean
}

/** Non-empty lines only, so the block can be centred whatever is known about the person. */
const lines = computed<Line[]>(() => {
  const p = props.person
  const w = textWidth.value
  const line = (text: string, size: number, weight: number, muted: boolean): Line => ({ text: fitMeasured(text, w, size, weight, measure), size, weight, muted })
  if (props.variant === 'wide') {
    // The name is never cut while it fits on two lines at a readable size.
    const name = fitName(p, w, measure, { fontSize: 12.5, minSize: 10.5, fontWeight: 600 })
    const birth = p.birth ? `${t(p.birth.type === 'baptism' ? 'tree.card.baptismShort' : 'tree.card.birthShort')} ${[formatFuzzyDate(p.birth.date), p.birth.placeName].filter(Boolean).join(', ')}` : ''
    const death = p.death ? `${p.death.type === 'burial' ? t('tree.card.burialShort') : '†'} ${[formatFuzzyDate(p.death.date), p.death.placeName].filter(Boolean).join(', ')}` : (p.living ? t('tree.card.living') : '')
    return [
      ...name.lines.map(text => ({ text, size: name.fontSize, weight: 600, muted: false })),
      line(birth, 11, 400, true),
      line(death, 11, 400, true)
    ].filter(l => l.text)
  }
  const given = p.givenNames.trim() || (surnames(p) ? '' : displayName(p))
  return [
    line(given || surnames(p), 13, 600, false),
    line(given ? surnames(p) : '', 12, 500, false),
    line(lifeSpan(p) || p.occupation || '', 11, 400, true)
  ].filter(l => l.text)
})

/** Vertical centre of each line, with the whole block centred in the card. */
const lineY = computed(() => {
  const heights = lines.value.map(l => l.size * LEADING)
  let top = (props.height - heights.reduce((sum, h) => sum + h, 0)) / 2
  return heights.map((h) => {
    const centre = top + h / 2
    top += h
    return centre
  })
})

const ariaLabel = computed(() => [
  displayName(props.person),
  isHome.value ? t('people.detail.homePerson') : '',
  props.relation,
  lifeSpan(props.person),
  props.repeated ? t('tree.card.repeated') : '',
  t(props.openable ? 'tree.card.keyboardHint' : 'tree.card.keyboardHintSelect')
].filter(Boolean).join('. '))

function onKey(event: KeyboardEvent) {
  if (event.key === 'Enter') {
    event.preventDefault()
    if (props.openable) emit('open')
    else emit('select')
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
    :style="{ '--card-opacity': props.opacity }"
    role="button"
    tabindex="0"
    :aria-label="ariaLabel"
    @click="emit('select')"
    @dblclick.stop="props.openable && emit('open')"
    @keydown="onKey"
  >
    <title>{{ [displayName(props.person), props.relation].filter(Boolean).join(' · ') }}</title>
    <rect
      class="tree-card-bg"
      :width="props.width"
      :height="props.height"
      :rx="RADIUS"
    />
    <path
      :d="stripPath"
      :style="{ fill: accent }"
    />
    <rect
      class="tree-card-outline"
      :width="props.width"
      :height="props.height"
      :rx="RADIUS"
      :stroke-dasharray="props.repeated ? '5 4' : undefined"
    />
    <template v-if="props.avatar">
      <circle
        :cx="avatarCx"
        :cy="props.height / 2"
        :r="avatarR"
        :style="{ fill: soft, stroke: accent }"
        stroke-width="1.5"
      />
      <template v-if="props.person.photoMediaId">
        <!-- One clip per card: ids stay unique when a chart is drawn twice (screen and print). -->
        <clipPath :id="clipId">
          <circle
            :cx="avatarCx"
            :cy="props.height / 2"
            :r="avatarR"
          />
        </clipPath>
        <image
          :href="mediaUrl(props.person.photoMediaId)"
          v-bind="photoBox"
          :preserveAspectRatio="props.person.photoRegion ? 'none' : 'xMidYMid slice'"
          :clip-path="`url(#${clipId})`"
        />
      </template>
      <text
        v-else-if="!isHome"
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
    </template>
    <image
      v-if="isHome"
      href="/seal.svg"
      :x="seal.x"
      :y="seal.y"
      :width="seal.size"
      :height="seal.size"
    />
    <text
      v-for="(line, i) in lines"
      :key="i"
      :x="textX"
      :y="lineY[i]"
      dominant-baseline="central"
      :font-size="line.size"
      :font-weight="line.weight"
      :class="line.muted ? 'tree-text-muted' : 'tree-text'"
    >
      {{ line.text }}
    </text>
    <g
      v-if="props.repeated"
      :transform="`translate(${props.width - (props.variant === 'wide' ? 12 : 30)}, ${props.height - 12})`"
    >
      <title>{{ t('tree.card.repeatedTitle') }}</title>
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
      v-if="props.openable && props.variant === 'compact'"
      class="tree-open"
      :transform="`translate(${props.width - 14}, 14)`"
      role="link"
      :aria-label="t('tree.card.openProfileOf', { name: displayName(props.person) })"
      @click.stop="emit('open')"
      @dblclick.stop
    >
      <title>{{ t('tree.card.openProfile') }}</title>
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
  transition: opacity 150ms;
}

.tree-card:not(:hover, :focus-visible) {
  opacity: var(--card-opacity);
}

.tree-card-bg {
  fill: var(--ui-bg-elevated);
}

/* Drawn over the strip, so a highlighted border runs unbroken round the card. */
.tree-card-outline {
  fill: none;
  stroke: var(--ui-border-accented);
  stroke-width: 1;
  transition: stroke 150ms;
}

.tree-card:hover .tree-card-outline {
  stroke: var(--ui-text-dimmed);
}

.tree-card.is-focus .tree-card-outline {
  stroke: var(--ui-primary);
  stroke-width: 2.5;
}

.tree-card:focus-visible .tree-card-outline {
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
