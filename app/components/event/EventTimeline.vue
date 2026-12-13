<script setup lang="ts">
import {
  EVENT_TYPE_ICONS,
  EVENT_TYPE_LABELS,
  PARTICIPANT_ROLE_LABELS,
  type ParticipantRole
} from '#shared/constants/domain'
import type { EventView, FamilyView, Person } from '#shared/types/api'
import { approximateAge, formatFuzzyDate } from '#shared/utils/dates'
import { displayName } from '#shared/utils/names'

/**
 * The facts of a person's life in date order. Events where the person only took part (as a
 * godparent, a witness…) read "Madrina en el bautismo de X" and look lighter.
 */
const props = defineProps<{
  events: EventView[]
  person: Person
  families: FamilyView[]
}>()
const emit = defineEmits<{ edit: [EventView], remove: [EventView], cite: [EventView] }>()

const NO_AGE = new Set(['birth', 'baptism'])

function roleOf(event: EventView): ParticipantRole | null {
  if (event.familyId && event.familyPartnerIds.includes(props.person.id)) return 'principal'
  const own = event.participants.filter(p => p.personId === props.person.id)
  if (own.some(p => p.role === 'principal')) return 'principal'
  return own[0]?.role ?? null
}

function roleLabel(role: ParticipantRole): string {
  if (role === 'godparent') return props.person.sex === 'female' ? 'Madrina' : props.person.sex === 'male' ? 'Padrino' : 'Padrino o madrina'
  return PARTICIPANT_ROLE_LABELS[role]
}

function partnerName(event: EventView): string | null {
  const family = props.families.find(f => f.id === event.familyId)
  const partner = family && [family.partner1, family.partner2].find(p => p && p.id !== props.person.id)
  return partner ? displayName(partner) : null
}

function principals(event: EventView): string {
  return event.participants.filter(p => p.role === 'principal' && p.personId !== props.person.id).map(p => p.name).join(' y ')
}

const items = computed(() => props.events.map((event) => {
  const role = roleOf(event)
  const own = role === 'principal'
  let title = EVENT_TYPE_LABELS[event.type]
  if (event.value) title = event.type === 'other' ? event.value : `${title}: ${event.value}`
  if (own && event.familyId) {
    const partner = partnerName(event)
    if (partner) title = `${title} con ${partner}`
  }
  let subtitle: string | null = null
  if (!own && role) {
    const who = principals(event) || (event.familyPartnerIds.length ? 'una pareja' : '')
    subtitle = `${roleLabel(role)} · ${EVENT_TYPE_LABELS[event.type].toLowerCase()}${who ? ` de ${who}` : ''}`
  }
  const age = own && !NO_AGE.has(event.type) ? approximateAge(props.person.birth?.date, event.date) : null
  const others = event.participants.filter(p => p.personId !== props.person.id && (own ? true : p.role !== 'principal'))
  return { event, own, title, subtitle, age, others }
}))
</script>

<template>
  <ol class="relative">
    <li
      v-for="item in items"
      :key="item.event.id"
      class="group relative flex gap-3 pb-5 last:pb-0"
    >
      <span
        class="absolute left-4 top-9 -bottom-0 w-px bg-default group-last:hidden"
        aria-hidden="true"
      />
      <span
        class="relative z-10 grid size-8 shrink-0 place-items-center rounded-full ring-1"
        :class="item.own ? 'bg-primary/10 text-primary ring-primary/25' : 'bg-muted text-muted ring-default'"
      >
        <UIcon
          :name="EVENT_TYPE_ICONS[item.event.type]"
          class="size-4"
        />
      </span>
      <div class="min-w-0 flex-1 pt-0.5">
        <div class="flex items-start gap-2">
          <div class="min-w-0 flex-1">
            <p
              class="font-medium leading-snug"
              :class="item.own ? 'text-highlighted' : 'text-toned'"
            >
              <template v-if="item.subtitle">
                {{ item.subtitle }}
              </template>
              <template v-else>
                {{ item.title }}
              </template>
            </p>
            <p class="text-sm text-muted">
              <span
                v-if="item.event.date"
                class="tabular-nums"
              >{{ formatFuzzyDate(item.event.date, 'long') }}</span>
              <span v-if="item.event.date && item.event.place"> · </span>
              <NuxtLink
                v-if="item.event.place"
                :to="`/lugares/${item.event.place.id}`"
                class="hover:text-primary"
              >{{ item.event.place.name }}</NuxtLink>
              <span v-if="item.age !== null && item.age > 0"> · a los {{ item.age }} años</span>
              <span
                v-if="!item.event.date && !item.event.place"
                class="text-dimmed"
              >Sin fecha ni lugar</span>
            </p>
          </div>
          <div class="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
            <UButton
              size="xs"
              color="neutral"
              variant="ghost"
              icon="i-lucide-book-marked"
              aria-label="Añadir fuente"
              @click="emit('cite', item.event)"
            />
            <UButton
              size="xs"
              color="neutral"
              variant="ghost"
              icon="i-lucide-pencil"
              aria-label="Editar"
              @click="emit('edit', item.event)"
            />
            <UButton
              size="xs"
              color="neutral"
              variant="ghost"
              icon="i-lucide-trash-2"
              aria-label="Eliminar"
              @click="emit('remove', item.event)"
            />
          </div>
        </div>
        <p
          v-if="item.event.description"
          class="mt-1 text-sm text-toned"
        >
          {{ item.event.description }}
        </p>
        <div
          v-if="item.others.length || item.event.citationCount || item.event.mediaCount"
          class="mt-1.5 flex flex-wrap items-center gap-1.5"
        >
          <NuxtLink
            v-for="p in item.others"
            :key="p.id"
            :to="`/personas/${p.personId}`"
            class="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-toned hover:text-primary"
          >
            <span class="text-dimmed">{{ PARTICIPANT_ROLE_LABELS[p.role] }}:</span> {{ p.name }}
          </NuxtLink>
          <UBadge
            v-if="item.event.citationCount"
            size="sm"
            color="secondary"
            variant="subtle"
            icon="i-lucide-book-marked"
            :label="item.event.citationCount === 1 ? '1 fuente' : `${item.event.citationCount} fuentes`"
          />
          <UBadge
            v-if="item.event.mediaCount"
            size="sm"
            color="neutral"
            variant="subtle"
            icon="i-lucide-paperclip"
            :label="String(item.event.mediaCount)"
          />
        </div>
      </div>
    </li>
  </ol>
</template>
