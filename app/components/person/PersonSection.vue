<script setup lang="ts">
/** Titled block of the person page, with an optional count and action buttons on the right. */
const props = defineProps<{
  title: string
  icon?: string
  count?: number
}>()
</script>

<template>
  <section class="rounded-lg border border-default bg-elevated/60">
    <header class="flex items-center gap-2 px-4 pt-3.5 pb-2">
      <UIcon
        v-if="props.icon"
        :name="props.icon"
        class="size-4 text-primary shrink-0"
      />
      <h2 class="text-base font-semibold text-highlighted truncate">
        {{ props.title }}
      </h2>
      <span
        v-if="props.count"
        class="text-xs text-dimmed tabular-nums"
      >{{ props.count }}</span>
      <div class="ml-auto flex items-center gap-1">
        <slot name="actions" />
      </div>
    </header>
    <div class="px-4 pb-4">
      <slot />
    </div>
  </section>
</template>
