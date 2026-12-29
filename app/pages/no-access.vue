<script setup lang="ts">
definePageMeta({ layout: false })
const { t } = useI18n()
const signOut = useSignOut()
useHead({ title: () => t('common.pageTitle', { title: t('auth.noAccessTitle') }) })
</script>

<template>
  <div class="min-h-dvh grid place-items-center p-4 bg-default">
    <UEmpty
      icon="i-lucide-lock"
      :title="t('auth.noAccessHeading')"
      :description="t('auth.noAccessDescription')"
      class="max-w-md"
    >
      <template #actions>
        <UButton
          :label="t('auth.switchAccount')"
          icon="i-lucide-log-out"
          @click="signOut"
        />
      </template>
    </UEmpty>
  </div>
</template>
