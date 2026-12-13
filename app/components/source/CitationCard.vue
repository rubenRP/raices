<script setup lang="ts">
import { CITATION_QUALITY_LABELS, type CitationQuality } from '#shared/constants/domain'
import type { CitationView } from '#shared/types/api'

/**
 * One citation: what it supports (or which source it comes from), where in the source, its
 * reliability and a collapsible transcription.
 */
const props = withDefaults(defineProps<{
  citation: CitationView
  /** Show the source title (on person pages) instead of what the citation supports. */
  showSource?: boolean
}>(), { showSource: false })
const emit = defineEmits<{ edit: [CitationView], delete: [CitationView] }>()

const QUALITY_COLORS: Record<CitationQuality, 'success' | 'info' | 'warning' | 'neutral'> = {
  primary: 'success',
  secondary: 'info',
  questionable: 'warning',
  unknown: 'neutral'
}

const open = ref(false)
</script>

<template>
  <div class="rounded-lg border border-default bg-elevated/40 px-4 py-3 space-y-2">
    <div class="flex items-start gap-3">
      <UIcon
        :name="props.showSource ? 'i-lucide-book-open' : props.citation.personId ? 'i-lucide-user' : props.citation.familyId ? 'i-lucide-heart-handshake' : 'i-lucide-calendar'"
        class="size-4 mt-1 text-muted shrink-0"
      />
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
          <NuxtLink
            v-if="props.showSource"
            :to="`/fuentes/${props.citation.sourceId}`"
            class="font-medium text-highlighted hover:text-primary"
          >
            {{ props.citation.sourceTitle }}
          </NuxtLink>
          <NuxtLink
            v-else-if="props.citation.personId"
            :to="`/personas/${props.citation.personId}`"
            class="font-medium text-highlighted hover:text-primary"
          >
            {{ props.citation.targetLabel }}
          </NuxtLink>
          <span
            v-else
            class="font-medium text-highlighted"
          >{{ props.citation.targetLabel }}</span>
          <UBadge
            :label="CITATION_QUALITY_LABELS[props.citation.quality]"
            :color="QUALITY_COLORS[props.citation.quality]"
            variant="subtle"
            size="sm"
          />
        </div>
        <p
          v-if="props.citation.detail"
          class="text-sm text-muted"
        >
          {{ props.citation.detail }}
        </p>
        <p
          v-if="props.showSource && props.citation.targetLabel"
          class="text-xs text-dimmed"
        >
          Sobre: {{ props.citation.targetLabel }}
        </p>
      </div>
      <div class="flex shrink-0 -mr-2 -mt-1">
        <UButton
          icon="i-lucide-pencil"
          color="neutral"
          variant="ghost"
          size="sm"
          aria-label="Editar cita"
          @click="emit('edit', props.citation)"
        />
        <UButton
          icon="i-lucide-trash-2"
          color="neutral"
          variant="ghost"
          size="sm"
          aria-label="Eliminar cita"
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
        :label="open ? 'Ocultar transcripción' : 'Ver transcripción'"
        color="neutral"
        variant="link"
        size="sm"
        class="px-0"
      />
      <template #content>
        <blockquote class="mt-1 border-l-2 border-primary/40 pl-3 font-serif text-[0.95rem] leading-relaxed whitespace-pre-line text-toned">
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
</template>
