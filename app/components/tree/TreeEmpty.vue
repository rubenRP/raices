<script setup lang="ts">
/** Shown by the charts when the tree has nobody yet. */
const { t } = useI18n()
</script>

<template>
  <div class="grid place-items-center h-full p-6">
    <UEmpty
      icon="i-lucide-sprout"
      :title="t('tree.empty.title')"
      :description="t('tree.empty.description')"
      :actions="[{ label: t('tree.empty.action'), icon: 'i-lucide-users', to: '/people' }]"
    />
  </div>
</template>
