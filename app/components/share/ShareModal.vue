<script setup lang="ts">
import type { ShareKind } from '#shared/constants/domain'
import type { PersonSummary } from '#shared/types/api'
import { displayName } from '#shared/utils/names'

/** Makes links to a person's tree or page, and lists the ones they already have. */
const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{
  kind: ShareKind
  person: PersonSummary
  /** Generations above and below, for trees. */
  up?: number
  down?: number
}>()
const { t } = useI18n()

const title = computed(() => t(props.kind === 'tree' ? 'share.dialog.treeTitle' : 'share.dialog.personTitle', { name: displayName(props.person) }))
</script>

<template>
  <UModal
    v-model:open="open"
    :title="title"
    :description="t('share.dialog.description')"
  >
    <template #body>
      <ShareForm
        :kind="props.kind"
        :person="props.person"
        :up="props.up"
        :down="props.down"
      />
    </template>
  </UModal>
</template>
