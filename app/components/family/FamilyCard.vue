<script setup lang="ts">
import { FAMILY_KINDS, type FamilyKind } from '#shared/constants/domain'
import type { ChildLink, EventView, FamilyView } from '#shared/types/api'
import { formatFuzzyDate } from '#shared/utils/dates'
import { enumLabel } from '#shared/utils/labels'

/** One union of the person: the partner, the wedding (if recorded) and their children. */
const props = defineProps<{
  family: FamilyView
  personId: string
  events: EventView[]
  /** Without buttons to change anything, nor links to other pages: for share links. */
  readonly?: boolean
}>()
const emit = defineEmits<{
  'set-partner': [slot: 'partner1Id' | 'partner2Id']
  'add-child': []
  'remove-child': [child: ChildLink]
  'change-kind': [kind: FamilyKind]
  'add-marriage': []
  'edit-event': [event: EventView]
  'remove': []
}>()
const { t } = useI18n()

const partner = computed(() => [props.family.partner1, props.family.partner2].find(p => p && p.id !== props.personId) ?? null)
const emptySlot = computed<'partner1Id' | 'partner2Id'>(() => (props.family.partner1 ? 'partner2Id' : 'partner1Id'))
const marriage = computed(() => props.events.find(e => e.familyId === props.family.id && e.type === 'marriage') ?? null)
const otherCoupleEvents = computed(() => props.events.filter(e => e.familyId === props.family.id && e.type !== 'marriage'))

/** «Casados 12 de marzo de 1890 en Astorga», with whichever of date and place is known. */
const marriageText = computed(() => {
  const m = marriage.value
  if (!m) return ''
  const date = m.date ? formatFuzzyDate(m.date, 'long') : ''
  const place = m.place?.name ?? ''
  if (date && place) return t('families.card.marriedDatePlace', { date, place })
  if (date) return t('families.card.marriedDate', { date })
  if (place) return t('families.card.marriedPlace', { place })
  return t('families.card.married')
})

function editEvent(event: EventView) {
  if (!props.readonly) emit('edit-event', event)
}

const menu = computed(() => [
  FAMILY_KINDS.map(kind => ({
    label: enumLabel('familyKind', kind),
    type: 'checkbox' as const,
    checked: props.family.kind === kind,
    onSelect: () => emit('change-kind', kind)
  })),
  [{ label: t('families.card.deleteUnion'), icon: 'i-lucide-trash-2', color: 'error' as const, onSelect: () => emit('remove') }]
])
</script>

<template>
  <div class="py-4 first:pt-1 last:pb-0 space-y-3">
    <div class="flex items-start gap-2">
      <div class="min-w-0 flex-1">
        <PersonChip
          v-if="partner"
          :person="partner"
          :link="!props.readonly"
        />
        <div
          v-else
          class="flex items-center gap-2"
        >
          <span class="text-sm text-muted italic">{{ t('families.card.unknownPartner') }}</span>
          <UButton
            v-if="!props.readonly"
            size="xs"
            color="neutral"
            variant="outline"
            icon="i-lucide-user-plus"
            :label="t('families.card.setPartner')"
            @click="emit('set-partner', emptySlot)"
          />
        </div>
      </div>
      <UBadge
        color="neutral"
        variant="subtle"
        size="sm"
        :label="enumLabel('familyKind', props.family.kind)"
      />
      <UDropdownMenu
        v-if="!props.readonly"
        :items="menu"
        :content="{ align: 'end' }"
      >
        <UButton
          icon="i-lucide-ellipsis"
          color="neutral"
          variant="ghost"
          size="xs"
          :aria-label="t('common.moreActions')"
        />
      </UDropdownMenu>
    </div>

    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <component
        :is="props.readonly ? 'span' : 'button'"
        v-if="marriage"
        :type="props.readonly ? undefined : 'button'"
        class="inline-flex items-center gap-1.5 text-toned"
        :class="{ 'hover:text-primary': !props.readonly }"
        @click="editEvent(marriage)"
      >
        <span class="size-1.5 rotate-45 bg-primary" />
        {{ marriageText }}
      </component>
      <UButton
        v-else-if="!props.readonly && props.family.kind !== 'partnership'"
        size="xs"
        color="neutral"
        variant="link"
        icon="i-lucide-heart-handshake"
        class="px-0"
        :label="t('families.card.addMarriage')"
        @click="emit('add-marriage')"
      />
      <component
        :is="props.readonly ? 'span' : 'button'"
        v-for="e in otherCoupleEvents"
        :key="e.id"
        :type="props.readonly ? undefined : 'button'"
        class="text-xs text-muted"
        :class="{ 'hover:text-primary': !props.readonly }"
        @click="editEvent(e)"
      >
        {{ t(e.type === 'divorce' ? 'families.card.separation' : 'families.card.banns', { date: formatFuzzyDate(e.date) }).trim() }}
      </component>
    </div>

    <div>
      <div class="flex items-center justify-between mb-1.5">
        <h3 class="label-caps">
          {{ t('families.card.children') }} <span class="font-mono tracking-normal">{{ props.family.children.length || '' }}</span>
        </h3>
        <UButton
          v-if="!props.readonly"
          size="xs"
          color="primary"
          variant="link"
          icon="i-lucide-plus"
          :label="t('families.card.addChild')"
          @click="emit('add-child')"
        />
      </div>
      <ul
        v-if="props.family.children.length"
        class="space-y-2"
      >
        <li
          v-for="child in props.family.children"
          :key="child.person.id"
          class="group flex items-center gap-2"
        >
          <PersonChip
            :person="child.person"
            :link="!props.readonly"
            size="sm"
            class="flex-1"
          />
          <UBadge
            v-if="child.relation !== 'biological'"
            size="sm"
            color="secondary"
            variant="subtle"
            :label="enumLabel('childRelation', child.relation)"
          />
          <UButton
            v-if="!props.readonly"
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-unlink"
            class="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
            :aria-label="t('families.card.removeChild')"
            @click="emit('remove-child', child)"
          />
        </li>
      </ul>
      <p
        v-else
        class="text-sm text-dimmed"
      >
        {{ t('families.card.noChildren') }}
      </p>
    </div>
  </div>
</template>
