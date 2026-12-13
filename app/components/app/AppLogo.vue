<script setup lang="ts">
/**
 * The rubricated initial: a Newsreader "R" on rubric red, like the painted capitals that open each
 * entry of a parish register. The glyph is an outline (not text) so it renders without the font.
 */
const props = withDefaults(defineProps<{ size?: 'sm' | 'md' | 'lg' }>(), { size: 'md' })
</script>

<template>
  <svg
    viewBox="0 0 64 64"
    class="shrink-0"
    :class="{ 'size-7': props.size === 'sm', 'size-8': props.size === 'md', 'size-14': props.size === 'lg' }"
    aria-hidden="true"
  >
    <rect
      width="64"
      height="64"
      rx="4"
      fill="#9B2C1F"
    />
    <rect
      v-if="props.size === 'lg'"
      x="5"
      y="5"
      width="54"
      height="54"
      rx="1"
      fill="none"
      stroke="#F5F0E6"
      stroke-opacity="0.6"
      stroke-width="1"
    />
    <path
      fill="#F5F0E6"
      d="M29.28 30.42Q32.81 30.42 34.7 28.52Q36.59 26.63 36.59 22.95Q36.59 20.62 35.79 19.03Q34.98 17.44 33.23 16.62Q31.49 15.81 28.65 15.81H19.31L20.69 14H31.39Q36.42 14 39.35 15.12Q42.27 16.24 43.53 18.16Q44.78 20.09 44.78 22.54Q44.78 24.82 43.51 26.75Q42.24 28.68 39.72 29.89Q37.21 31.1 33.48 31.26V31.17Q36.05 31.25 37.74 31.95Q39.43 32.65 40.52 33.96Q41.62 35.27 42.38 37.25L45.33 44.37Q46.1 46.21 46.77 47.1Q47.43 47.99 48.31 48.25Q49.2 48.51 50.62 48.51V49.75Q46.8 50.03 44.42 50Q42.04 49.96 40.66 49.48Q39.27 49 38.49 47.99Q37.7 46.97 37.03 45.31L33.45 36.3Q32.76 34.55 32.09 33.69Q31.43 32.82 30.67 32.53Q29.9 32.23 28.86 32.23H20.48L19.06 30.42ZM25.93 14V47.73L30.13 48.93V49.75H13.38V48.93L17.58 47.73V15.99L13.38 14.83V14Z"
    />
  </svg>
</template>
