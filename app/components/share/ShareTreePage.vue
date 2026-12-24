<script setup lang="ts">
import type { SharedTree } from '#shared/types/api'
import { buildIndex } from '#shared/utils/tree/graph'

/** A tree as a share link shows it. It can be centred on anyone in it, but leads to no one's page. */
const props = defineProps<{ view: SharedTree }>()
const { t } = useI18n()

const index = computed(() => buildIndex(props.view.graph))
const focusId = ref(props.view.personId)
</script>

<template>
  <div class="relative flex-1 overflow-hidden bg-muted/40">
    <TreeHourglass
      :index="index"
      :focus-id="focusId"
      :up="props.view.up"
      :down="props.view.down"
      :openable="false"
      @select="(personId) => (focusId = personId)"
    />
    <UButton
      v-if="focusId !== props.view.personId"
      icon="i-lucide-undo-2"
      color="neutral"
      variant="outline"
      class="absolute left-3 top-3 bg-default"
      :label="t('share.page.backToStart')"
      @click="focusId = props.view.personId"
    />
  </div>
</template>
