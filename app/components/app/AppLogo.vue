<script setup lang="ts">
withDefaults(defineProps<{ size?: 'sm' | 'md' | 'lg' }>(), { size: 'md' })
</script>

<template>
  <span
    class="inline-flex items-center justify-center rounded-lg bg-primary text-inverted shrink-0"
    :class="{ 'size-7': size === 'sm', 'size-8': size === 'md', 'size-12 rounded-xl': size === 'lg' }"
    aria-hidden="true"
  >
    <svg
      viewBox="0 0 64 64"
      class="size-[78%]"
      fill="none"
      stroke="currentColor"
      stroke-width="4.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d="M32 10v22" />
      <path d="M32 22c-6-6-12-6-16-4M32 22c6-6 12-6 16-4" />
      <path d="M32 32c0 8-6 12-14 14M32 32c0 8 6 12 14 14M32 32v22" />
    </svg>
  </span>
</template>
