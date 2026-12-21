<script setup lang="ts">
definePageMeta({ layout: false })
const { t } = useI18n()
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
        <ClientOnly>
          <SignOutButton redirect-url="/login">
            <UButton
              :label="t('auth.switchAccount')"
              icon="i-lucide-log-out"
            />
          </SignOutButton>
        </ClientOnly>
      </template>
    </UEmpty>
  </div>
</template>
