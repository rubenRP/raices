<script setup lang="ts">
import type { MediaLink, MediaView } from '#shared/types/api'
import { mediaTitle } from '#shared/utils/media'
import { type MediaRegion, MIN_SIDE, type Point, regionSquare, squareAround, squareBetween } from '#shared/utils/regions'

/**
 * A photo with a square on each person marked in it, named when the pointer is over the photo.
 * Unless `readonly`, squares can be drawn, moved and removed. Emits `changed` after each one saved.
 */
const props = defineProps<{
  item: MediaView
  /** The person whose page this is: their square always shows, and is the first one to draw. */
  personId?: string
  readonly?: boolean
}>()
const emit = defineEmits<{ changed: [] }>()

const { t } = useI18n()
const api = useApi()
const notify = useNotify()

/** The link just saved, until the parent brings the photo up to date. */
const saved = ref<MediaLink | null>(null)
const links = computed(() => saved.value
  ? [...props.item.links.filter(l => l.id !== saved.value!.id), saved.value]
  : props.item.links)
const tags = computed(() => links.value.flatMap(l => (l.personId && l.region ? [{ personId: l.personId, name: l.label, region: l.region }] : [])))
type Tag = (typeof tags.value)[number]

const tagging = ref(false)
/** The square being drawn or changed, and whose it is. */
const draft = ref<MediaRegion | null>(null)
const draftPersonId = ref<string | null>(null)
/** The saved tag that the draft changes; null for a new one. */
const editing = ref<Tag | null>(null)
const saving = ref(false)

watch(() => props.item, (item, before) => {
  saved.value = null
  if (item.id !== before.id) stop()
})

const shownTags = computed(() => tags.value.filter(tag => tag.personId !== editing.value?.personId))

function stop() {
  tagging.value = false
  discard()
}

function discard() {
  draft.value = null
  editing.value = null
}

function edit(tag: Tag) {
  editing.value = tag
  draftPersonId.value = tag.personId
  draft.value = tag.region
}

/** Sets the square. A new one is likely for the person of the page, or for the only one linked without a square. */
function place(region: MediaRegion) {
  if (!draft.value) {
    const pending = links.value.flatMap(l => (l.personId && !l.region ? [l.personId] : []))
    const own = props.personId && !tags.value.some(tag => tag.personId === props.personId) ? props.personId : null
    draftPersonId.value = own ?? (pending.length === 1 ? pending[0]! : null)
  }
  draft.value = region
}

async function save(region: MediaRegion | null) {
  if (!draftPersonId.value) return
  saving.value = true
  try {
    saved.value = await api<MediaLink>(`/api/media/${props.item.id}/links`, {
      method: 'POST',
      body: { personId: draftPersonId.value, region }
    })
    discard()
    emit('changed')
  } catch (error) {
    notify.error(error)
  } finally {
    saving.value = false
  }
}

/* --------------------------------- drawing -------------------------------- */

const frame = useTemplateRef<HTMLElement>('frame')
const CORNERS: Point[] = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }]

/** Drawing and resizing pull a corner away from the fixed one, `anchor`; moving keeps the side. */
type Gesture = { kind: 'draw' | 'resize', anchor: Point } | { kind: 'move', grab: Point, side: number }
let gesture: Gesture | null = null
/** Whether the pointer went far enough to change the square. If not, it was a click. */
let moved = false

function pointerAt(event: PointerEvent): Point {
  const box = frame.value!.getBoundingClientRect()
  return { x: event.clientX - box.left, y: event.clientY - box.top }
}

function frameSize() {
  const { width, height } = frame.value!.getBoundingClientRect()
  return { width, height }
}

function begin(event: PointerEvent, started: Gesture) {
  if (event.button !== 0 || saving.value) return
  gesture = started
  moved = false
  frame.value!.setPointerCapture(event.pointerId)
}

function beginMove(event: PointerEvent) {
  const { centre, side } = regionSquare(draft.value!, frameSize())
  const pointer = pointerAt(event)
  begin(event, { kind: 'move', grab: { x: centre.x - pointer.x, y: centre.y - pointer.y }, side })
}

function beginResize(event: PointerEvent, corner: Point) {
  const { x, y, width, height } = draft.value!
  const size = frameSize()
  begin(event, { kind: 'resize', anchor: { x: (x + width * (1 - corner.x)) * size.width, y: (y + height * (1 - corner.y)) * size.height } })
}

function onPointerMove(event: PointerEvent) {
  if (!gesture) return
  const pointer = pointerAt(event)
  const size = frameSize()
  if (gesture.kind === 'move') {
    place(squareAround({ x: pointer.x + gesture.grab.x, y: pointer.y + gesture.grab.y }, size, gesture.side))
    return
  }
  const region = squareBetween(gesture.anchor, pointer, size)
  if (region.width * size.width < MIN_SIDE) return
  moved = true
  place(region)
}

function onPointerUp(event: PointerEvent) {
  const clicked = gesture?.kind === 'draw' && !moved
  gesture = null
  if (!clicked) return
  // The smallest one under the pointer: squares of people standing together overlap.
  const pointer = pointerAt(event)
  const size = frameSize()
  const [x, y] = [pointer.x / size.width, pointer.y / size.height]
  const [tag] = shownTags.value
    .filter(({ region: r }) => x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height)
    .sort((a, b) => a.region.width - b.region.width)
  if (tag) edit(tag)
  else place(squareAround(pointer, size))
}

const ARROWS: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 }
}

/** The same with the keyboard: Enter places a square, the arrows move it, + and − change its size. */
function onKey(event: KeyboardEvent) {
  const size = frameSize()
  const arrow = ARROWS[event.key]
  const scale = event.key === '+' ? 1.1 : event.key === '-' ? 1 / 1.1 : null
  if (!draft.value) {
    if (event.key !== 'Enter' && event.key !== ' ') return
    place(squareAround({ x: size.width / 2, y: size.height / 2 }, size))
  } else if (arrow || scale) {
    const { centre, side } = regionSquare(draft.value, size)
    const step = Math.min(size.width, size.height) * 0.02
    place(squareAround({ x: centre.x + (arrow?.x ?? 0) * step, y: centre.y + (arrow?.y ?? 0) * step }, size, side * (scale ?? 1)))
  } else return
  event.preventDefault()
}

const percent = (value: number) => `${value * 100}%`
const boxStyle = (r: MediaRegion) => ({ left: percent(r.x), top: percent(r.y), width: percent(r.width), height: percent(r.height) })

/** Under the square, or over it near the bottom, and never past the sides of the photo. */
function labelClass(r: MediaRegion) {
  const centre = r.x + r.width / 2
  return [
    r.y + r.height > 0.88 ? 'bottom-full mb-1' : 'top-full mt-1',
    centre < 0.2 ? 'left-0' : centre > 0.8 ? 'right-0' : 'left-1/2 -translate-x-1/2'
  ]
}
</script>

<template>
  <div class="space-y-3">
    <div class="grid place-items-center overflow-hidden rounded-lg bg-muted ring-1 ring-default">
      <div
        ref="frame"
        class="group/photo relative max-w-full overflow-hidden"
        :class="tagging && 'touch-none select-none'"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="gesture = null"
      >
        <img
          :src="props.item.url"
          :alt="mediaTitle(props.item)"
          draggable="false"
          class="block w-auto max-w-full max-h-[65vh]"
        >
        <div
          v-if="tagging"
          class="absolute inset-0 cursor-crosshair focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
          role="application"
          tabindex="0"
          :aria-label="t('media.tags.surface')"
          @pointerdown="begin($event, { kind: 'draw', anchor: pointerAt($event) })"
          @keydown="onKey"
        />
        <!-- Clicks on a square go to the surface under it, so that another can be drawn from inside. -->
        <component
          :is="tagging ? 'button' : 'span'"
          v-for="tag in shownTags"
          :key="tag.personId"
          :type="tagging ? 'button' : undefined"
          :aria-label="tagging ? t('media.tags.edit', { name: tag.name }) : undefined"
          class="pointer-events-none absolute rounded-xs border-2 border-white outline outline-black/50 transition-opacity"
          :class="!tagging && tag.personId !== props.personId && 'opacity-0 group-hover/photo:opacity-100 [@media(hover:none)]:opacity-100'"
          :style="boxStyle(tag.region)"
          @click="edit(tag)"
        >
          <span
            class="absolute whitespace-nowrap rounded-xs bg-black/70 px-1.5 py-0.5 text-xs text-white transition-opacity"
            :class="[labelClass(tag.region), !tagging && 'opacity-0 group-hover/photo:opacity-100 [@media(hover:none)]:opacity-100']"
          >{{ tag.name }}</span>
        </component>
        <div
          v-if="draft"
          class="absolute cursor-move rounded-xs border-2 border-primary shadow-[0_0_0_9999px_rgb(0_0_0/0.45)]"
          :style="boxStyle(draft)"
          @pointerdown="beginMove"
        >
          <span
            v-for="corner in CORNERS"
            :key="`${corner.x}${corner.y}`"
            class="absolute size-3 -translate-1/2 rounded-full border-2 border-primary bg-white"
            :class="corner.x === corner.y ? 'cursor-nwse-resize' : 'cursor-nesw-resize'"
            :style="{ left: percent(corner.x), top: percent(corner.y) }"
            @pointerdown.stop="beginResize($event, corner)"
          />
        </div>
      </div>
    </div>

    <template v-if="!props.readonly">
      <UButton
        v-if="!tagging"
        icon="i-lucide-scan-face"
        color="neutral"
        variant="outline"
        size="sm"
        :label="t('media.tags.start')"
        @click="tagging = true"
      />
      <div
        v-else-if="!draft"
        class="flex items-start justify-between gap-3"
      >
        <p class="text-sm text-muted">
          {{ t('media.tags.hint') }}
        </p>
        <UButton
          color="neutral"
          variant="outline"
          size="sm"
          class="shrink-0"
          :label="t('media.tags.done')"
          @click="stop"
        />
      </div>
      <div
        v-else
        class="flex flex-wrap items-center gap-2"
      >
        <p
          v-if="editing"
          class="min-w-48 flex-1 truncate font-display text-highlighted"
        >
          {{ editing.name }}
        </p>
        <PersonPicker
          v-else
          v-model="draftPersonId"
          class="min-w-48 flex-1"
          :placeholder="t('media.tags.who')"
          :exclude="tags.map(tag => tag.personId)"
        />
        <div class="ml-auto flex flex-wrap justify-end gap-2">
          <UButton
            v-if="editing"
            icon="i-lucide-trash-2"
            color="error"
            variant="ghost"
            :label="t('media.tags.remove')"
            :disabled="saving"
            @click="save(null)"
          />
          <UButton
            color="neutral"
            variant="ghost"
            :label="t('common.cancel')"
            :disabled="saving"
            @click="discard"
          />
          <UButton
            :label="t('common.save')"
            :loading="saving"
            :disabled="!draftPersonId"
            @click="save(draft)"
          />
        </div>
      </div>
    </template>
  </div>
</template>
