<script setup lang="ts">
import type { PersonSummary } from '#shared/types/api'
import { displayName, initials } from '#shared/utils/names'

/** Photo or serif initials in a thin ring tinted by sex (the same tints as the charts). */
const props = withDefaults(defineProps<{
  person: Pick<PersonSummary, 'givenNames' | 'surname1' | 'surname2' | 'sex' | 'photoMediaId'>
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '3xl'
}>(), { size: 'md' })

const ring = computed(() => ({
  male: 'ring-[var(--tree-male)] text-[var(--tree-male)]',
  female: 'ring-[var(--tree-female)] text-[var(--tree-female)]',
  unknown: 'ring-[var(--tree-unknown)] text-[var(--tree-unknown)]'
}[props.person.sex]))
</script>

<template>
  <UAvatar
    :src="props.person.photoMediaId ? `/api/media/${props.person.photoMediaId}/file` : undefined"
    :alt="displayName(props.person)"
    :text="initials(props.person)"
    :size="props.size"
    class="ring-1 bg-elevated font-display font-medium"
    :class="ring"
    loading="lazy"
  />
</template>
