<script setup lang="ts">
import { EVENT_TYPE_ICONS } from '#shared/constants/domain'
import type { EventView } from '#shared/types/api'
import { formatFuzzyDate } from '#shared/utils/dates'

/** One event in the timeline: icon, title, date, place (pans the map) and the people involved. */
const props = defineProps<{
  event: EventView
  title: string
  people: Array<{ id: string, name: string }>
  /** The selected person's role when it is not a protagonist (e.g. godparent). */
  role: string | null
  selected: boolean
}>()
const emit = defineEmits<{ place: [placeId: string] }>()
const { t } = useI18n()

const hasCoordinates = computed(() => props.event.place?.latitude != null && props.event.place?.longitude != null)
</script>

<template>
  <li
    class="flex gap-3 rounded-md p-2 -mx-2 transition-colors"
    :class="props.selected ? 'bg-primary/10 ring-1 ring-primary/30' : 'hover:bg-elevated'"
    :data-place="props.event.place?.id"
  >
    <span class="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-elevated ring-1 ring-default text-muted">
      <UIcon
        :name="EVENT_TYPE_ICONS[props.event.type]"
        class="size-4"
      />
    </span>
    <div class="min-w-0 text-sm">
      <p class="font-medium text-highlighted">
        {{ props.title }}
        <UBadge
          v-if="props.role"
          :label="props.role"
          color="neutral"
          variant="subtle"
          size="sm"
          class="ms-1 align-middle"
        />
      </p>
      <p class="text-muted">
        <span
          v-if="props.event.date"
          class="tabular-nums"
        >{{ formatFuzzyDate(props.event.date, 'long') }}</span>
        <template v-if="props.event.date && props.event.place">
          ·
        </template>
        <button
          v-if="props.event.place && hasCoordinates"
          type="button"
          class="inline-flex items-center gap-0.5 hover:text-primary underline-offset-2 hover:underline"
          :title="t('timeline.viewPlaceOnMap', { place: props.event.place.name })"
          @click="emit('place', props.event.place.id)"
        >
          <UIcon
            name="i-lucide-map-pin"
            class="size-3.5"
          />{{ props.event.place.name }}
        </button>
        <span v-else-if="props.event.place">{{ props.event.place.name }}</span>
      </p>
      <p
        v-if="props.people.length"
        class="mt-0.5"
      >
        <template
          v-for="(person, i) in props.people"
          :key="person.id"
        >
          <template v-if="i > 0">
            {{ i === props.people.length - 1 ? ` ${t('timeline.and')} ` : ', ' }}
          </template>
          <NuxtLink
            :to="`/people/${person.id}`"
            class="text-toned hover:text-primary hover:underline underline-offset-2"
          >{{ person.name }}</NuxtLink>
        </template>
      </p>
      <p
        v-if="props.event.description"
        class="mt-0.5 text-muted line-clamp-2"
      >
        {{ props.event.description }}
      </p>
    </div>
  </li>
</template>
