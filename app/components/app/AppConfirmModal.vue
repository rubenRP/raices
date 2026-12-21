<script setup lang="ts">
const props = withDefaults(defineProps<{
  title: string
  description?: string
  confirmLabel?: string
  danger?: boolean
}>(), { confirmLabel: undefined, danger: true, description: undefined })

const emit = defineEmits<{ close: [boolean] }>()
const { t } = useI18n()
</script>

<template>
  <UModal
    :title="props.title"
    :description="props.description"
    :ui="{ footer: 'justify-end' }"
    @update:open="(open: boolean) => !open && emit('close', false)"
  >
    <template #footer>
      <UButton
        color="neutral"
        variant="ghost"
        :label="t('common.cancel')"
        @click="emit('close', false)"
      />
      <UButton
        :color="props.danger ? 'error' : 'primary'"
        :label="props.confirmLabel ?? t('common.delete')"
        autofocus
        @click="emit('close', true)"
      />
    </template>
  </UModal>
</template>
