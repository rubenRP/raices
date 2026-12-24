<script setup lang="ts">
import type { ChildRelation } from '#shared/constants/domain'
import type { FamilyView, PersonSummary } from '#shared/types/api'
import { enumLabel } from '#shared/utils/labels'

type ParentFamily = FamilyView & { relation: ChildRelation }
type Mode = 'father' | 'mother' | 'parent'

/**
 * The person's parents (one block per family of origin: biological, adoptive, foster…) and their
 * siblings. Emits intents; the page opens the modals.
 */
const props = defineProps<{
  personId: string
  families: ParentFamily[]
  /** Without buttons to change anything, nor links to other pages: for share links. */
  readonly?: boolean
}>()
const emit = defineEmits<{
  'add-parent': [mode: Mode, relation: ChildRelation]
  'add-origin': []
  'add-sibling': []
  'unlink': [family: ParentFamily]
}>()
const { t } = useI18n()

const hasParents = (family: ParentFamily) => !!(family.partner1 || family.partner2)
/** Once a parent is known, siblings are added as their children, from the parent's page. */
const canAddSibling = computed(() => !props.readonly && props.families.length > 0 && !props.families.some(hasParents))
/** A family can hold only siblings; without the buttons to add the parents it would be blank. */
const shownFamilies = computed(() => (props.readonly ? props.families.filter(hasParents) : props.families))

/** What the empty partner slot of a family probably is, from the sex of the parent already there. */
function missingMode(family: ParentFamily, slot: 'partner1' | 'partner2'): Mode {
  const other = slot === 'partner1' ? family.partner2 : family.partner1
  if (other?.sex === 'female') return 'father'
  if (other?.sex === 'male') return 'mother'
  return slot === 'partner1' ? 'father' : 'mother'
}

const MODE_LABEL: Record<Mode, string> = { father: t('families.addFather'), mother: t('families.addMother'), parent: t('families.addParent') }

const siblings = computed(() => {
  const seen = new Set<string>([props.personId])
  const list: Array<{ person: PersonSummary, note: string | null }> = []
  for (const family of props.families) {
    for (const child of family.children) {
      if (seen.has(child.person.id)) continue
      seen.add(child.person.id)
      list.push({ person: child.person, note: child.relation !== 'biological' ? enumLabel('childRelation', child.relation) : null })
    }
  }
  return list
})
</script>

<template>
  <div class="space-y-4">
    <div
      v-if="!props.readonly && !props.families.length"
      class="flex flex-wrap gap-2"
    >
      <UButton
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        size="sm"
        :label="t('families.addFather')"
        @click="emit('add-parent', 'father', 'biological')"
      />
      <UButton
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        size="sm"
        :label="t('families.addMother')"
        @click="emit('add-parent', 'mother', 'biological')"
      />
      <UButton
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        size="sm"
        :label="t('families.addSibling')"
        @click="emit('add-sibling')"
      />
    </div>

    <div
      v-for="family in shownFamilies"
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
          :label="family.relation === 'biological' ? t('families.parents.biologicalParents') : t('families.parents.parentage', { relation: enumLabel('childRelation', family.relation).toLowerCase() })"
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
              :link="!props.readonly"
            />
            <UButton
              v-else-if="!props.readonly"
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
          v-if="!props.readonly && (hasParents(family) || family.children.length > 1)"
          :items="[{ label: hasParents(family) ? t('families.parents.unlink') : t('families.parents.unlinkSiblings'), icon: 'i-lucide-unlink', color: 'error', onSelect: () => emit('unlink', family) }]"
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
    </div>

    <UButton
      v-if="!props.readonly && props.families.length"
      icon="i-lucide-plus"
      color="neutral"
      variant="link"
      size="xs"
      class="px-0"
      :label="t('families.parents.otherParentage')"
      @click="emit('add-origin')"
    />

    <div
      v-if="siblings.length || canAddSibling"
      :class="{ 'border-t border-default pt-3': shownFamilies.length }"
    >
      <h3
        v-if="siblings.length"
        class="label-caps mb-2"
      >
        {{ t('families.parents.siblings') }} <span class="font-mono tracking-normal">{{ siblings.length }}</span>
      </h3>
      <ul
        v-if="siblings.length"
        class="space-y-2"
      >
        <li
          v-for="s in siblings"
          :key="s.person.id"
        >
          <PersonChip
            :person="s.person"
            :link="!props.readonly"
            size="sm"
            :detail="s.note ?? undefined"
          />
        </li>
      </ul>
      <UButton
        v-if="canAddSibling"
        icon="i-lucide-plus"
        color="neutral"
        variant="ghost"
        size="sm"
        class="-ml-2 mt-1"
        :label="t('families.addSibling')"
        @click="emit('add-sibling')"
      />
    </div>
  </div>
</template>
