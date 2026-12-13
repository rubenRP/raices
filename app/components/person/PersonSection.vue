<script setup lang="ts">
/**
 * Titled block of the person page, set like a chapter of a register: serif heading over an ink
 * rule, with an optional count and action buttons on the right.
 */
const props = defineProps<{
  title: string
  /** Kept for callers; the register look has no icons in headings. */
  icon?: string
  count?: number
}>()
</script>

<template>
  <section>
    <header class="flex items-baseline gap-2 border-b border-inverted/80 pb-1.5">
      <h2 class="text-2xl font-medium text-highlighted truncate">
        {{ props.title }}
      </h2>
      <span
        v-if="props.count"
        class="font-mono text-sm text-muted"
      >· {{ props.count }}</span>
      <div class="ml-auto flex items-center gap-1 self-center">
        <slot name="actions" />
      </div>
    </header>
    <div class="pt-3">
      <slot />
    </div>
  </section>
</template>
