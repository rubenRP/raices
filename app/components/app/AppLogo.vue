<script setup lang="ts">
/**
 * The rubricated initial: a gothic woodcut "R" printed in rubric red, like the capitals that open
 * a chapter in old books. It is adapted from a font; docs/logo.md has its origin and license.
 */
defineProps<{ size: 'sm' | 'lg' }>()
</script>

<template>
  <img
    src="/logo.svg"
    alt=""
    class="shrink-0"
    :class="size === 'lg' ? 'size-28' : 'size-10'"
  >
</template>
