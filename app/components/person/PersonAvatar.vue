<script setup lang="ts">
import type { PersonSummary } from '#shared/types/api'
import { displayName, initials } from '#shared/utils/names'

const props = withDefaults(defineProps<{
  person: Pick<PersonSummary, 'givenNames' | 'surname1' | 'surname2' | 'sex' | 'photoMediaId'>
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '3xl'
}>(), { size: 'md' })

const ring = computed(() => ({
  male: 'ring-[var(--tree-male)] bg-[var(--tree-male-soft)] text-[var(--tree-male)]',
  female: 'ring-[var(--tree-female)] bg-[var(--tree-female-soft)] text-[var(--tree-female)]',
  unknown: 'ring-[var(--tree-unknown)] bg-[var(--tree-unknown-soft)] text-[var(--tree-unknown)]'
}[props.person.sex]))
</script>

<template>
  <UAvatar
    :src="props.person.photoMediaId ? `/api/media/${props.person.photoMediaId}/file` : undefined"
    :alt="displayName(props.person)"
    :text="initials(props.person)"
    :size="props.size"
    class="ring-2 font-semibold"
    :class="ring"
    loading="lazy"
  />
</template>
