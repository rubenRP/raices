<script setup lang="ts">
import { NuxtLink } from '#components'
import type { PersonSummary } from '#shared/types/api'
import { lifeSpan } from '#shared/utils/format'
import { displayName } from '#shared/utils/names'

/** Avatar, name and life span, linking to the person's page. */
const props = withDefaults(defineProps<{
  person: PersonSummary
  size?: 'sm' | 'md' | 'lg'
  link?: boolean
  detail?: string
}>(), { size: 'md', link: true, detail: undefined })
</script>

<template>
  <component
    :is="props.link ? NuxtLink : 'div'"
    :to="props.link ? `/personas/${props.person.id}` : undefined"
    class="group flex items-center gap-3 min-w-0"
  >
    <PersonAvatar
      :person="props.person"
      :size="props.size === 'lg' ? 'lg' : props.size === 'sm' ? 'xs' : 'sm'"
    />
    <span class="min-w-0">
      <span
        class="block truncate font-medium text-highlighted"
        :class="[props.link && 'group-hover:text-primary', props.size === 'sm' && 'text-sm']"
      >
        {{ displayName(props.person) }}
      </span>
      <span
        v-if="props.detail || lifeSpan(props.person)"
        class="block truncate text-xs text-muted tabular-nums"
      >
        {{ props.detail ?? lifeSpan(props.person) }}
      </span>
    </span>
  </component>
</template>
