<script setup lang="ts">
import type { ParticipantRole } from '#shared/constants/domain'
import type { EventView, FamilyView, PersonSummary } from '#shared/types/api'
import { approximateAge, formatFuzzyDate } from '#shared/utils/dates'
import { enumLabel } from '#shared/utils/labels'
import { displayName } from '#shared/utils/names'

/**
 * The facts of a person's life in date order, set as the ledger of a register: date, fact and
 * place, with footnote calls to the sources that back each fact. Events where the person only
 * took part (as a godparent, a witness…) read "Madrina · bautismo de X" and look lighter.
 */
const props = defineProps<{
  events: EventView[]
  person: PersonSummary
  families: FamilyView[]
  /** Footnote numbers of the citations of each event, by event id. */
  footnotes?: Record<string, number[]>
  /** Without buttons to change anything, nor links to other pages: for share links. */
  readonly?: boolean
}>()
const emit = defineEmits<{ edit: [EventView], remove: [EventView], cite: [EventView] }>()
const { t, locale } = useI18n()

const NO_AGE = new Set(['birth', 'baptism'])

function roleOf(event: EventView): ParticipantRole | null {
  if (event.familyId && event.familyPartnerIds.includes(props.person.id)) return 'principal'
  const own = event.participants.filter(p => p.personId === props.person.id)
  if (own.some(p => p.role === 'principal')) return 'principal'
  return own[0]?.role ?? null
}

function roleLabel(role: ParticipantRole): string {
  if (role === 'godparent' && props.person.sex === 'female') return t('events.timeline.godmother')
  if (role === 'godparent' && props.person.sex === 'male') return t('events.timeline.godfather')
  return enumLabel('participantRole', role)
}

function partnerName(event: EventView): string | null {
  const family = props.families.find(f => f.id === event.familyId)
  const partner = family && [family.partner1, family.partner2].find(p => p && p.id !== props.person.id)
  return partner ? displayName(partner) : null
}

function principals(event: EventView): string {
  const names = event.participants.filter(p => p.role === 'principal' && p.personId !== props.person.id).map(p => p.name)
  return new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(names)
}

const items = computed(() => props.events.map((event) => {
  const role = roleOf(event)
  const own = role === 'principal'
  const typeLabel = enumLabel('eventType', event.type)
  let title = typeLabel
  if (event.value) title = event.type === 'other' ? event.value : t('events.timeline.withValue', { type: typeLabel, value: event.value })
  if (own && event.familyId) {
    const partner = partnerName(event)
    if (partner) title = t('events.timeline.withPartner', { event: title, partner })
  }
  let subtitle: string | null = null
  if (!own && role) {
    const who = principals(event) || (event.familyPartnerIds.length ? t('events.timeline.aCouple') : '')
    const params = { role: roleLabel(role), event: typeLabel.toLowerCase(), who }
    subtitle = who ? t('events.timeline.asParticipantOf', params) : t('events.timeline.asParticipant', params)
  }
  const age = own && !NO_AGE.has(event.type) ? approximateAge(props.person.birth?.date, event.date) : null
  const others = event.participants.filter(p => p.personId !== props.person.id && (own ? true : p.role !== 'principal'))
  const notes = props.footnotes?.[event.id] ?? []
  return { event, own, title: subtitle ?? title, age, others, notes, approximate: !!event.date && event.date.qualifier !== 'exact' }
}))
</script>

<template>
  <table class="w-full text-sm">
    <thead class="hidden sm:table-header-group">
      <tr class="label-caps text-left">
        <th
          scope="col"
          class="w-32 pb-1.5 pr-4 font-semibold"
        >
          {{ t('common.date') }}
        </th>
        <th
          scope="col"
          class="pb-1.5 pr-4 font-semibold"
        >
          {{ t('events.timeline.event') }}
        </th>
        <th
          scope="col"
          class="hidden md:table-cell w-[30%] pb-1.5 pr-4 font-semibold"
        >
          {{ t('common.place') }}
        </th>
        <th
          v-if="!props.readonly"
          scope="col"
          class="w-0 pb-1.5"
        >
          <span class="sr-only">{{ t('common.actions') }}</span>
        </th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="item in items"
        :key="item.event.id"
        class="group align-top border-t border-default"
      >
        <td class="py-3 pr-3 sm:pr-4 font-mono text-[0.8125rem] text-highlighted w-24 sm:w-32">
          <span
            v-if="item.event.date"
            :class="item.approximate && 'border border-dashed border-muted px-1 py-px text-toned'"
          >{{ formatFuzzyDate(item.event.date) }}</span>
          <span
            v-else
            class="text-dimmed"
          >{{ t('events.timeline.undated') }}</span>
        </td>
        <td class="py-2.5 pr-4">
          <p
            class="font-display text-[1.0625rem] leading-snug"
            :class="item.own ? 'text-highlighted' : 'text-toned italic'"
          >
            {{ item.title }}<sup
              v-if="item.notes.length"
              class="footnote-ref pl-0.5"
            >{{ item.notes.join(',') }}</sup>
          </p>
          <p
            v-if="item.event.place || (item.age !== null && item.age > 0)"
            class="text-muted"
          >
            <span
              v-if="item.event.place && props.readonly"
              class="md:hidden"
            >{{ item.event.place.name }}</span>
            <NuxtLink
              v-else-if="item.event.place"
              :to="`/places/${item.event.place.id}`"
              class="md:hidden hover:text-primary"
            >{{ item.event.place.name }}</NuxtLink>
            <span
              v-if="item.event.place && item.age !== null && item.age > 0"
              class="md:hidden"
            > · </span>
            <span v-if="item.age !== null && item.age > 0">{{ t('events.timeline.atAge', { age: item.age }) }}</span>
          </p>
          <p
            v-if="item.event.description"
            class="mt-0.5 text-toned"
          >
            {{ item.event.description }}
          </p>
          <p
            v-if="item.others.length || item.event.mediaCount"
            class="mt-0.5 text-muted"
          >
            <template
              v-for="(p, i) in item.others"
              :key="p.id"
            >
              <span v-if="i > 0">; </span>
              {{ enumLabel('participantRole', p.role) }}:
              <span v-if="props.readonly">{{ p.name }}</span>
              <NuxtLink
                v-else
                :to="`/people/${p.personId}`"
                class="text-secondary hover:text-primary"
              >{{ p.name }}</NuxtLink>
            </template>
            <span
              v-if="item.event.mediaCount"
              class="inline-flex items-center gap-0.5 whitespace-nowrap"
              :class="{ 'ml-2': item.others.length > 0 }"
            >
              <UIcon
                name="i-lucide-paperclip"
                class="size-3.5"
              />{{ item.event.mediaCount }}
            </span>
          </p>
        </td>
        <td class="hidden md:table-cell py-3 pr-4 text-muted">
          <span v-if="item.event.place && props.readonly">{{ item.event.place.name }}</span>
          <NuxtLink
            v-else-if="item.event.place"
            :to="`/places/${item.event.place.id}`"
            class="hover:text-primary"
          >
            {{ item.event.place.name }}
          </NuxtLink>
        </td>
        <td
          v-if="!props.readonly"
          class="py-2 whitespace-nowrap"
        >
          <div class="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
            <UButton
              size="xs"
              color="neutral"
              variant="ghost"
              icon="i-lucide-book-marked"
              :aria-label="t('events.timeline.addSource')"
              @click="emit('cite', item.event)"
            />
            <UButton
              size="xs"
              color="neutral"
              variant="ghost"
              icon="i-lucide-pencil"
              :aria-label="t('common.edit')"
              @click="emit('edit', item.event)"
            />
            <UButton
              size="xs"
              color="neutral"
              variant="ghost"
              icon="i-lucide-trash-2"
              :aria-label="t('common.delete')"
              @click="emit('remove', item.event)"
            />
          </div>
        </td>
      </tr>
    </tbody>
  </table>
</template>
