<script setup lang="ts">
import type { CitationView } from '#shared/types/api'
import { enumLabel } from '#shared/utils/labels'

/**
 * One citation, set as a footnote: its number (when the page numbers them), the source or what
 * it supports, where in the source, its reliability and a collapsible transcription.
 */
const props = withDefaults(defineProps<{
  citation: CitationView
  /** Show the source title (on person pages) instead of what the citation supports. */
  showSource?: boolean
  /** Footnote number, matching the call next to the fact. */
  number?: number
  /** Without buttons to change anything, nor links to other pages: for share links. */
  readonly?: boolean
  /** The one a search result points to: scrolls to it and opens its transcription. */
  focused?: boolean
}>(), { showSource: false, number: undefined, readonly: false, focused: false })
const emit = defineEmits<{ edit: [CitationView], delete: [CitationView] }>()

const { t } = useI18n()
const open = ref(false)

const card = useTemplateRef('card')
watch(() => props.focused, async (focused) => {
  if (!focused) return
  open.value = true
  await nextTick()
  card.value?.scrollIntoView({ block: 'start' })
}, { immediate: true })
</script>

<template>
  <div
    ref="card"
    class="group flex gap-3 py-2.5 scroll-mt-4"
    :class="props.focused && 'bg-primary/5 -mx-3 px-3'"
  >
    <span
      v-if="props.number"
      class="w-5 shrink-0 text-right text-sm font-bold text-primary tabular-nums"
    >{{ props.number }}</span>
    <div class="min-w-0 flex-1 space-y-1">
      <div class="flex items-start gap-2">
        <div class="min-w-0 flex-1 text-sm leading-relaxed">
          <span
            v-if="props.showSource && props.readonly"
            class="font-semibold text-highlighted"
          >{{ props.citation.sourceTitle }}</span>
          <NuxtLink
            v-else-if="props.showSource"
            :to="`/sources/${props.citation.sourceId}`"
            class="font-semibold text-highlighted hover:text-primary"
          >{{ props.citation.sourceTitle }}</NuxtLink>
          <NuxtLink
            v-else-if="props.citation.personId"
            :to="`/people/${props.citation.personId}`"
            class="font-semibold text-highlighted hover:text-primary"
          >{{ props.citation.targetLabel }}</NuxtLink>
          <span
            v-else
            class="font-semibold text-highlighted"
          >{{ props.citation.targetLabel }}</span><span
            v-if="props.citation.detail"
          >, <span class="font-mono text-[0.8125rem]">{{ props.citation.detail }}</span></span>.
          <span
            class="text-muted"
            :class="props.citation.quality === 'questionable' && 'text-warning'"
          >{{ enumLabel('citationQuality', props.citation.quality) }}.</span>
          <span
            v-if="props.showSource && props.citation.targetLabel"
            class="block text-xs text-dimmed"
          >{{ t('sources.citation.about', { target: props.citation.targetLabel }) }}</span>
        </div>
        <div
          v-if="!props.readonly"
          class="flex shrink-0 -mr-1.5 -mt-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity"
        >
          <UButton
            icon="i-lucide-pencil"
            color="neutral"
            variant="ghost"
            size="xs"
            :aria-label="t('sources.citation.edit')"
            @click="emit('edit', props.citation)"
          />
          <UButton
            icon="i-lucide-trash-2"
            color="neutral"
            variant="ghost"
            size="xs"
            :aria-label="t('sources.citation.delete')"
            @click="emit('delete', props.citation)"
          />
        </div>
      </div>

      <UCollapsible
        v-if="props.citation.transcription"
        v-model:open="open"
      >
        <UButton
          :icon="open ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
          :label="open ? t('sources.citation.hideTranscription') : t('sources.citation.showTranscription')"
          color="secondary"
          variant="link"
          size="xs"
          class="px-0"
        />
        <template #content>
          <blockquote class="mt-1 bg-elevated border border-default px-3 py-2 font-display italic text-[0.95rem] leading-relaxed whitespace-pre-line text-toned">
            {{ props.citation.transcription }}
          </blockquote>
        </template>
      </UCollapsible>

      <p
        v-if="props.citation.notes"
        class="text-xs text-muted whitespace-pre-line"
      >
        {{ props.citation.notes }}
      </p>
    </div>
  </div>
</template>
