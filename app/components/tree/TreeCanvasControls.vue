<script setup lang="ts">
import { enumLabel } from '#shared/utils/labels'

/** Camera buttons and legend over the interactive tree. Its parent has to be positioned. */
const props = defineProps<{
  /** The root person is in the chart. */
  home?: boolean
  /** The cards lead to each person's page. */
  openable?: boolean
  /** The chart may draw someone more than once. */
  repeats?: boolean
  /** The chart has dashed lines, to children who are not biological. */
  dashed?: boolean
  /** Some cards are set back, so that the chosen ones stand out. */
  faded?: boolean
}>()
const emit = defineEmits<{ zoom: [factor: number], center: [], showAll: [] }>()
const { t } = useI18n()
</script>

<template>
  <div class="contents">
    <div class="absolute right-3 bottom-3 flex flex-col gap-1">
      <UButton
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        class="bg-default"
        :aria-label="t('common.zoomIn')"
        @click="emit('zoom', 1.25)"
      />
      <UButton
        icon="i-lucide-minus"
        color="neutral"
        variant="outline"
        class="bg-default"
        :aria-label="t('common.zoomOut')"
        @click="emit('zoom', 0.8)"
      />
      <UButton
        icon="i-lucide-locate-fixed"
        color="neutral"
        variant="outline"
        class="bg-default"
        :aria-label="t('tree.interactivePage.centerFocus')"
        @click="emit('center')"
      />
      <UButton
        icon="i-lucide-maximize"
        color="neutral"
        variant="outline"
        class="bg-default"
        :aria-label="t('tree.interactivePage.showAll')"
        @click="emit('showAll')"
      />
    </div>

    <div class="absolute left-3 bottom-3 rounded-md bg-default/90 ring-1 ring-default px-3 py-2 text-xs text-muted flex flex-wrap items-center gap-x-3 gap-y-1 max-w-[calc(100%-5rem)]">
      <span class="inline-flex items-center gap-1.5"><span class="legend-swatch bg-[var(--tree-male)]" />{{ enumLabel('sex', 'male') }}</span>
      <span class="inline-flex items-center gap-1.5"><span class="legend-swatch bg-[var(--tree-female)]" />{{ enumLabel('sex', 'female') }}</span>
      <span class="inline-flex items-center gap-1.5"><span class="legend-swatch bg-[var(--tree-unknown)]" />{{ t('tree.unspecifiedSex') }}</span>
      <span
        v-if="props.repeats"
        class="inline-flex items-center gap-1.5"
      ><span aria-hidden="true">↻</span>{{ t('tree.repeated') }}</span>
      <span
        v-if="props.dashed"
        class="inline-flex items-center gap-1.5"
      ><span
        aria-hidden="true"
        class="w-4 border-t-2 border-dashed border-[var(--tree-line)]"
      />{{ t('tree.notBiological') }}</span>
      <span
        v-if="props.faded"
        class="inline-flex items-center gap-1.5"
      ><span
        aria-hidden="true"
        class="legend-swatch bg-[var(--tree-unknown)] opacity-35"
      />{{ t('tree.kin.faded') }}</span>
      <span
        v-if="props.home"
        class="inline-flex items-center gap-1.5"
      ><img
        src="/seal.svg"
        alt=""
        class="size-4"
      >{{ t('people.detail.homePerson') }}</span>
      <span class="hidden sm:inline">{{ t(props.openable ? 'tree.interactivePage.hint' : 'tree.interactivePage.hintSelect') }}</span>
    </div>
  </div>
</template>

<style scoped>
.legend-swatch {
  display: inline-block;
  width: 0.75rem;
  height: 0.75rem;
  border-radius: 0.2rem;
}
</style>
