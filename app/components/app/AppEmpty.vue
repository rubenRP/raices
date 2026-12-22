<script setup lang="ts">
import type { ButtonProps } from '@nuxt/ui'

/**
 * A screen with nothing in it yet, under a flower from the alphabet of the logo (docs/logo.md).
 * Errors and searches without matches use UEmpty with an icon, which says what happened.
 */
defineProps<{ title: string, description: string, actions?: ButtonProps[] }>()
</script>

<template>
  <UEmpty
    :title="title"
    :description="description"
    :actions="actions"
  >
    <template #leading>
      <!-- A mask, so that the flower takes the primary colour of each colour mode. -->
      <span class="mb-2 size-28 bg-primary mask-[url(/flower.svg)] mask-contain mask-center mask-no-repeat" />
    </template>
    <template
      v-if="$slots.actions"
      #actions
    >
      <slot name="actions" />
    </template>
  </UEmpty>
</template>
