<script setup lang="ts">
import { isBrowserImage } from '#shared/utils/format'
import type { MediaItem } from '#shared/types/api'
import { mediaTitle } from '#shared/utils/media'

/** Square thumbnail: the image itself, or an icon for PDFs and other files. */
const props = withDefaults(defineProps<{ item: Pick<MediaItem, 'url' | 'contentType' | 'title' | 'kind'> & Partial<Pick<MediaItem, 'links'>>, size?: 'sm' | 'md' | 'lg' }>(), { size: 'md' })

const isImage = computed(() => isBrowserImage(props.item.contentType))
const icon = computed(() => props.item.contentType === 'application/pdf' ? 'i-lucide-file-text' : 'i-lucide-file')
</script>

<template>
  <div
    class="relative overflow-hidden rounded-md bg-muted ring-1 ring-default"
    :class="{ 'size-14': props.size === 'sm', 'size-28': props.size === 'md', 'aspect-square w-full': props.size === 'lg' }"
  >
    <img
      v-if="isImage"
      :src="props.item.url"
      :alt="mediaTitle(props.item)"
      loading="lazy"
      class="size-full object-cover"
    >
    <div
      v-else
      class="size-full grid place-items-center text-muted"
    >
      <UIcon
        :name="icon"
        class="size-1/3"
      />
    </div>
  </div>
</template>
