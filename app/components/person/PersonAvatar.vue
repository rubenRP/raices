<script setup lang="ts">
import type { PersonSummary } from '#shared/types/api'
import { displayName, initials } from '#shared/utils/names'

/**
 * Photo or serif initials in a thin ring tinted by sex (the same tints as the charts). The root
 * person has a seal instead of the initials, or on a corner of the photo.
 */
const props = withDefaults(defineProps<{
  person: Pick<PersonSummary, 'id' | 'givenNames' | 'surname1' | 'surname2' | 'sex' | 'photoMediaId'>
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '3xl'
}>(), { size: 'md' })

const { t } = useI18n()
const homePersonId = useHomePersonId()
const mediaUrl = useMediaUrl()
const sealUrl = `${useRuntimeConfig().app.baseURL}seal.svg`
const isHome = computed(() => props.person.id === homePersonId.value)
const sealed = computed(() => isHome.value && !props.person.photoMediaId)
const src = computed(() => {
  if (props.person.photoMediaId) return mediaUrl(props.person.photoMediaId)
  return sealed.value ? sealUrl : undefined
})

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
  <span class="relative inline-flex shrink-0">
    <UAvatar
      :src="src"
      :alt="sealed ? t('people.detail.homePerson') : displayName(props.person)"
      :text="initials(props.person)"
      :size="props.size"
      class="font-display font-medium"
      :class="sealed ? 'bg-transparent' : ['ring-1 bg-elevated', tint.ring]"
      :ui="ui"
      loading="lazy"
    />
    <img
      v-if="isHome && !sealed"
      src="/seal.svg"
      :alt="t('people.detail.homePerson')"
      class="absolute -right-0.5 -bottom-0.5 size-[45%] rounded-full ring-1 ring-bg"
    >
  </span>
</template>
