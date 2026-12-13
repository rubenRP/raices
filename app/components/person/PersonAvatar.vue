<script setup lang="ts">
import type { PersonSummary } from '#shared/types/api'
import { displayName, initials } from '#shared/utils/names'

/** Photo or serif initials in a thin ring tinted by sex (the same tints as the charts). */
const props = withDefaults(defineProps<{
  person: Pick<PersonSummary, 'givenNames' | 'surname1' | 'surname2' | 'sex' | 'photoMediaId'>
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '3xl'
}>(), { size: 'md' })

const tint = computed(() => ({
  male: { ring: 'ring-[var(--tree-male)]', text: 'text-[var(--tree-male)]' },
  female: { ring: 'ring-[var(--tree-female)]', text: 'text-[var(--tree-female)]' },
  unknown: { ring: 'ring-[var(--tree-unknown)]', text: 'text-[var(--tree-unknown)]' }
}[props.person.sex]))

/*
 * Newsreader's ascent puts the centre of its capitals 0.1 em above the centre of the line box
 * ((ascent − descent − capHeight) / 2 with 1470, 530 and 1340 units of 2000), so the initials are
 * nudged down by that much to sit in the middle of the circle.
 */
const ui = computed(() => ({ fallback: `translate-y-[0.1em] ${tint.value.text}` }))
</script>

<template>
  <UAvatar
    :src="props.person.photoMediaId ? `/api/media/${props.person.photoMediaId}/file` : undefined"
    :alt="displayName(props.person)"
    :text="initials(props.person)"
    :size="props.size"
    class="ring-1 bg-elevated font-display font-medium"
    :class="tint.ring"
    :ui="ui"
    loading="lazy"
  />
</template>
