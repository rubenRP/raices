<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const { t } = useI18n()
useHead({ title: () => t('common.pageTitle', { title: t('auth.errorTitle') }) })
</script>

<template>
  <UApp>
    <div class="min-h-dvh grid place-items-center p-4">
      <UEmpty
        icon="i-lucide-tree-deciduous"
        :title="props.error.statusCode === 404 ? t('auth.pageNotFound') : t('auth.somethingFailed')"
        :description="props.error.statusMessage || props.error.message"
      >
        <template #actions>
          <UButton
            :label="t('auth.backHome')"
            icon="i-lucide-house"
            @click="clearError({ redirect: '/' })"
          />
        </template>
      </UEmpty>
    </div>
  </UApp>
</template>
