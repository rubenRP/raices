<script setup lang="ts">
import { CHILD_RELATION_LABELS, FAMILY_KINDS, FAMILY_KIND_LABELS, type FamilyKind } from '#shared/constants/domain'
import type { ChildLink, EventView, FamilyView } from '#shared/types/api'
import { formatFuzzyDate } from '#shared/utils/dates'

/** One union of the person: the partner, the wedding (if recorded) and their children. */
const props = defineProps<{
  family: FamilyView
  personId: string
  events: EventView[]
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

const partner = computed(() => [props.family.partner1, props.family.partner2].find(p => p && p.id !== props.personId) ?? null)
const emptySlot = computed<'partner1Id' | 'partner2Id'>(() => (props.family.partner1 ? 'partner2Id' : 'partner1Id'))
const marriage = computed(() => props.events.find(e => e.familyId === props.family.id && e.type === 'marriage') ?? null)
const otherCoupleEvents = computed(() => props.events.filter(e => e.familyId === props.family.id && e.type !== 'marriage'))

const menu = computed(() => [
  FAMILY_KINDS.map(kind => ({
    label: FAMILY_KIND_LABELS[kind],
    type: 'checkbox' as const,
    checked: props.family.kind === kind,
    onSelect: () => emit('change-kind', kind)
  })),
  [{ label: 'Eliminar esta unión', icon: 'i-lucide-trash-2', color: 'error' as const, onSelect: () => emit('remove') }]
])
</script>

<template>
  <div class="rounded-lg border border-default bg-default/60 p-3.5 space-y-3">
    <div class="flex items-start gap-2">
      <div class="min-w-0 flex-1">
        <PersonChip
          v-if="partner"
          :person="partner"
        />
        <div
          v-else
          class="flex items-center gap-2"
        >
          <span class="text-sm text-muted italic">Pareja desconocida</span>
          <UButton
            size="xs"
            color="neutral"
            variant="outline"
            icon="i-lucide-user-plus"
            label="Indicar"
            @click="emit('set-partner', emptySlot)"
          />
        </div>
      </div>
      <UBadge
        color="neutral"
        variant="subtle"
        size="sm"
        :label="FAMILY_KIND_LABELS[props.family.kind]"
      />
      <UDropdownMenu
        :items="menu"
        :content="{ align: 'end' }"
      >
        <UButton
          icon="i-lucide-ellipsis"
          color="neutral"
          variant="ghost"
          size="xs"
          aria-label="Más acciones"
        />
      </UDropdownMenu>
    </div>

    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <button
        v-if="marriage"
        type="button"
        class="inline-flex items-center gap-1.5 text-toned hover:text-primary"
        @click="emit('edit-event', marriage)"
      >
        <UIcon
          name="i-lucide-heart-handshake"
          class="size-4 text-primary"
        />
        Casados
        <template v-if="marriage.date">
          {{ formatFuzzyDate(marriage.date, 'long') }}
        </template>
        <template v-if="marriage.place">
          en {{ marriage.place.name }}
        </template>
      </button>
      <UButton
        v-else-if="props.family.kind !== 'partnership'"
        size="xs"
        color="neutral"
        variant="link"
        icon="i-lucide-heart-handshake"
        class="px-0"
        label="Añadir boda"
        @click="emit('add-marriage')"
      />
      <button
        v-for="e in otherCoupleEvents"
        :key="e.id"
        type="button"
        class="text-xs text-muted hover:text-primary"
        @click="emit('edit-event', e)"
      >
        {{ e.type === 'divorce' ? 'Separación' : 'Amonestaciones' }} {{ formatFuzzyDate(e.date) }}
      </button>
    </div>

    <div>
      <div class="flex items-center justify-between mb-1.5">
        <h3 class="text-xs font-semibold uppercase tracking-wide text-dimmed font-sans">
          Hijos <span class="tabular-nums">{{ props.family.children.length || '' }}</span>
        </h3>
        <UButton
          size="xs"
          color="neutral"
          variant="ghost"
          icon="i-lucide-plus"
          label="Añadir hijo/a"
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
            size="sm"
            class="flex-1"
          />
          <UBadge
            v-if="child.relation !== 'biological'"
            size="sm"
            color="secondary"
            variant="subtle"
            :label="CHILD_RELATION_LABELS[child.relation]"
          />
          <UButton
            size="xs"
            color="neutral"
            variant="ghost"
            icon="i-lucide-unlink"
            class="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
            :aria-label="`Quitar de los hijos de esta unión`"
            @click="emit('remove-child', child)"
          />
        </li>
      </ul>
      <p
        v-else
        class="text-sm text-dimmed"
      >
        Sin hijos registrados.
      </p>
    </div>
  </div>
</template>
