<script setup lang="ts">
import { CHILD_RELATION_LABELS, type ChildRelation } from '#shared/constants/domain'
import type { FamilyView, PersonSummary } from '#shared/types/api'

type ParentFamily = FamilyView & { relation: ChildRelation }
type Mode = 'father' | 'mother' | 'parent'

/**
 * The person's parents (one block per family of origin: biological, adoptive, foster…) and their
 * siblings. Emits intents; the page opens the modals.
 */
const props = defineProps<{
  personId: string
  families: ParentFamily[]
}>()
const emit = defineEmits<{
  'add-parent': [mode: Mode, relation: ChildRelation]
  'add-origin': []
  'unlink': [family: ParentFamily]
}>()

/** What the empty partner slot of a family probably is, from the sex of the parent already there. */
function missingMode(family: ParentFamily, slot: 'partner1' | 'partner2'): Mode {
  const other = slot === 'partner1' ? family.partner2 : family.partner1
  if (other?.sex === 'female') return 'father'
  if (other?.sex === 'male') return 'mother'
  return slot === 'partner1' ? 'father' : 'mother'
}

const MODE_LABEL: Record<Mode, string> = { father: 'Añadir padre', mother: 'Añadir madre', parent: 'Añadir padre o madre' }

const siblings = computed(() => {
  const seen = new Set<string>([props.personId])
  const list: Array<{ person: PersonSummary, note: string | null }> = []
  for (const family of props.families) {
    for (const child of family.children) {
      if (seen.has(child.person.id)) continue
      seen.add(child.person.id)
      list.push({ person: child.person, note: child.relation !== 'biological' ? CHILD_RELATION_LABELS[child.relation] : null })
    }
  }
  return list
})
</script>

<template>
  <div class="space-y-4">
    <div
      v-if="!props.families.length"
      class="flex flex-wrap gap-2"
    >
      <UButton
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        size="sm"
        label="Añadir padre"
        @click="emit('add-parent', 'father', 'biological')"
      />
      <UButton
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        size="sm"
        label="Añadir madre"
        @click="emit('add-parent', 'mother', 'biological')"
      />
    </div>

    <div
      v-for="family in props.families"
      :key="family.id"
      class="space-y-2"
    >
      <div
        v-if="family.relation !== 'biological' || props.families.length > 1"
        class="flex items-center gap-2"
      >
        <UBadge
          :color="family.relation === 'biological' ? 'neutral' : 'secondary'"
          variant="subtle"
          size="sm"
          :label="family.relation === 'biological' ? 'Padres biológicos' : `Filiación: ${CHILD_RELATION_LABELS[family.relation].toLowerCase()}`"
        />
      </div>
      <div class="flex items-start gap-2">
        <div class="min-w-0 flex-1 space-y-2">
          <template
            v-for="slot in (['partner1', 'partner2'] as const)"
            :key="slot"
          >
            <PersonChip
              v-if="family[slot]"
              :person="family[slot]!"
            />
            <UButton
              v-else
              icon="i-lucide-plus"
              color="neutral"
              variant="ghost"
              size="sm"
              class="-ml-2"
              :label="MODE_LABEL[missingMode(family, slot)]"
              @click="emit('add-parent', missingMode(family, slot), family.relation)"
            />
          </template>
        </div>
        <UDropdownMenu
          :items="[{ label: 'Quitar el vínculo con estos padres', icon: 'i-lucide-unlink', color: 'error', onSelect: () => emit('unlink', family) }]"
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
    </div>

    <UButton
      v-if="props.families.length"
      icon="i-lucide-plus"
      color="neutral"
      variant="link"
      size="xs"
      class="px-0"
      label="Otra filiación (adopción, crianza…)"
      @click="emit('add-origin')"
    />

    <div
      v-if="siblings.length"
      class="border-t border-default pt-3"
    >
      <h3 class="text-sm font-semibold text-highlighted mb-2 font-sans">
        Hermanos <span class="text-xs font-normal text-dimmed tabular-nums">{{ siblings.length }}</span>
      </h3>
      <ul class="space-y-2">
        <li
          v-for="s in siblings"
          :key="s.person.id"
        >
          <PersonChip
            :person="s.person"
            size="sm"
            :detail="s.note ?? undefined"
          />
        </li>
      </ul>
    </div>
  </div>
</template>
